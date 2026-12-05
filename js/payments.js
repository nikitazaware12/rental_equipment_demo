if (App.init({ page: 'payments', title: 'Payments' })) (() => {
  const admin = Api.isAdmin(), g = id => document.getElementById(id), st = { q: '', type: '', page: 1, size: 10 };
  const TYPES = { RENT: 'Rental payment', DEPOSIT: 'Security deposit received', DEPOSIT_ADJUST: 'Deposit adjusted to dues', DEPOSIT_REFUND: 'Deposit refunded' };
  document.getElementById('page').innerHTML = `
  <div class="flex flex-wrap items-start justify-between gap-4 mb-6">
    <div><div class="text-[11px] font-semibold tracking-wide uppercase text-primary">Rentals</div><h1 class="text-[22px] font-bold tracking-tight text-gray-900">Payments &amp; Deposits</h1>
      <p class="text-[13px] text-gray-500">Record payments and deposits, adjust deposits against dues and print receipts.</p></div>
    <div class="flex gap-3 flex-wrap items-center"><div class="searchbox">${Icon('search', 14)}<input id="q" class="form-input" placeholder="Search payment, booking, customer…" autocomplete="off"></div>
      <button class="btn btn-primary" id="add">${Icon('plus', 16, 2.5)}Record Payment</button></div></div>
  <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mb-6 max-w-3xl">${Ui.statCard('rupee', 'Rent collected', 'c1')}${Ui.statCard('lock', 'Deposits held', 'c2')}${Ui.statCard('clock', 'Outstanding', 'c3')}</div>
  <div class="panel"><div class="panel-head"><div class="panel-title">Payment history <span class="count-pill" id="cnt">0</span></div>
    <div class="flex items-center gap-2 flex-wrap"><select id="typ" class="mini-select"><option value="">All types</option>${Object.entries(TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select><button class="btn btn-outline !py-1.5 !text-xs" id="rst">${Icon('reset', 13)}Reset</button></div></div>
    <div class="overflow-x-auto"><table class="tbl"><thead><tr><th>Payment ID</th><th>Date</th><th>Booking</th><th>Customer</th><th>Type</th><th>Mode / Ref</th><th class="r">Amount</th><th class="r">Actions</th></tr></thead><tbody id="rows"></tbody></table></div><div id="pg"></div></div>`;
  async function load() {
    const r = await Api.payments.list(st); g('cnt').textContent = r.total;
    g('c1').textContent = Fmt.money(r.summary.collected); g('c2').textContent = Fmt.money(r.summary.depositHeld); g('c3').textContent = Fmt.money(r.summary.outstanding);
    g('rows').innerHTML = r.items.length ? r.items.map(p => `<tr data-id="${p.id}"><td class="cell-main">${p.id}</td><td>${Fmt.date(p.date)}</td><td>${p.bookingId}</td><td>${Fmt.esc(p.customer)}</td><td>${TYPES[p.type]}</td><td>${p.mode}<div class="cell-sub">${Fmt.esc(p.reference || '')}</div></td><td class="r font-semibold">${Fmt.money(p.amount)}</td><td>${Ui.actions({ view: 1, edit: 1, del: admin })}</td></tr>`).join('') : '<tr><td colspan="8" class="empty">No payments found</td></tr>';
    g('rows').querySelectorAll('tr[data-id]').forEach(tr => tr.querySelectorAll('[data-act]').forEach(b => b.onclick = () => ({ view, edit, del }[b.dataset.act])(tr.dataset.id)));
    g('pg').innerHTML = ''; g('pg').appendChild(Ui.pager(r, p => { st.page = p; load(); }, s => { st.size = s; st.page = 1; load(); }));
  }
  async function add() {
    const bs = await Api.payments.payable();
    const el = Ui.modal({ title: 'Record Payment', width: 'max-w-xl', body: `<div class="grid sm:grid-cols-2 gap-4">
      <div class="sm:col-span-2">${Ui.field('Booking', `<select id="p_b" class="form-input"><option value="">Select booking…</option>${bs.map(b => `<option value="${b.id}">${b.id} — ${Fmt.esc(b.customer)} (balance ${Fmt.money(b.outstanding)})</option>`).join('')}</select>`, { req: 1 })}</div>
      <div class="sm:col-span-2" id="p_info"></div>
      ${Ui.field('Type', `<select id="p_t" class="form-input">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>`, { req: 1 })}
      ${Ui.field('Amount (₹)', `<input id="p_a" type="number" min="1" class="form-input">`, { req: 1 })}
      ${Ui.field('Mode', `<select id="p_m" class="form-input"><option>Cash</option><option>UPI</option><option>Bank Transfer</option><option>Cheque</option><option>Card</option></select>`)}
      ${Ui.field('Date', `<input id="p_d" type="date" class="form-input" max="${Api.util.today()}" value="${Api.util.today()}">`, { req: 1 })}
      <div class="sm:col-span-2">${Ui.field('Reference no.', `<input id="p_r" class="form-input" placeholder="Receipt / UTR / cheque no.">`, { hint: 'Used to catch duplicate entries' })}</div></div>`,
      onSave: async e => { const p = await Api.payments.add({ bookingId: e.querySelector('#p_b').value, type: e.querySelector('#p_t').value, amount: e.querySelector('#p_a').value, mode: e.querySelector('#p_m').value, date: e.querySelector('#p_d').value, reference: e.querySelector('#p_r').value.trim() }); Ui.toast('Payment ' + p.id + ' recorded'); load(); } });
    el.querySelector('#p_b').onchange = e => { const b = bs.find(x => x.id === e.target.value); el.querySelector('#p_info').innerHTML = b ? `<div class="bg-gray-50 border border-gray-200 rounded-lg p-3 text-[12.5px] grid grid-cols-2 gap-x-4"><span>Total</span><b class="text-right">${Fmt.money(b.total)}</b><span>Paid</span><b class="text-right">${Fmt.money(b.paid)}</b><span>Deposit held</span><b class="text-right">${Fmt.money(b.depositBalance)}</b><span>Outstanding</span><b class="text-right">${Fmt.money(b.outstanding)}</b></div>` : ''; if (b && !el.querySelector('#p_a').value) el.querySelector('#p_a').value = b.outstanding || ''; };
  }
  /* edit: booking is fixed, everything else can change. Same rules as "Record Payment" (balance is checked without this payment). */
  async function edit(id) {
    const p = await Api.payments.get(id);
    const opt = (list, v) => list.map(x => `<option ${x === v ? 'selected' : ''}>${x}</option>`).join('');
    Ui.modal({ title: 'Edit Payment ' + p.id, width: 'max-w-xl', saveText: 'Save changes', body: `<div class="grid sm:grid-cols-2 gap-4">
      <div class="sm:col-span-2">${Ui.field('Booking', `<input class="form-input" value="${p.bookingId} — ${Fmt.esc(p.customerInfo.name)}" disabled>`, { hint: 'Booking cannot be changed. Delete and re-record the payment to move it.' })}</div>
      ${Ui.field('Type', `<select id="e_t" class="form-input">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}" ${k === p.type ? 'selected' : ''}>${v}</option>`).join('')}</select>`, { req: 1 })}
      ${Ui.field('Amount (₹)', `<input id="e_a" type="number" min="1" class="form-input" value="${p.amount}">`, { req: 1 })}
      ${Ui.field('Mode', `<select id="e_m" class="form-input">${opt(['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Card'], p.mode)}</select>`)}
      ${Ui.field('Date', `<input id="e_d" type="date" class="form-input" max="${Api.util.today()}" value="${p.date}">`, { req: 1 })}
      <div class="sm:col-span-2">${Ui.field('Reference no.', `<input id="e_r" class="form-input" value="${Fmt.esc(p.reference || '')}" placeholder="Receipt / UTR / cheque no.">`)}</div></div>`,
      onSave: async e => { await Api.payments.update(id, { type: e.querySelector('#e_t').value, amount: e.querySelector('#e_a').value, mode: e.querySelector('#e_m').value, date: e.querySelector('#e_d').value, reference: e.querySelector('#e_r').value.trim() }); Ui.toast('Payment ' + id + ' updated'); load(); } });
  }
  async function view(id) {
    const p = await Api.payments.get(id);
    const el = Ui.modal({ title: 'Receipt ' + p.id, width: 'max-w-md', hideFooter: 1, body: receiptHtml(p) + `<button class="btn btn-primary w-full mt-4" id="prt">${Icon('print', 16)}Print receipt</button>` });
    el.querySelector('#prt').onclick = () => print(p);
  }
  const receiptHtml = p => `<div id="rcpt"><div class="text-center mb-3"><div class="font-bold text-base">Equipment Rental</div><div class="text-xs text-gray-500">Payment receipt</div></div>
    <dl class="kv"><dt>Receipt no.</dt><dd>${p.id}</dd><dt>Date</dt><dd>${Fmt.date(p.date)}</dd><dt>Customer</dt><dd>${Fmt.esc(p.customerInfo.name)}${p.customerInfo.company ? ', ' + Fmt.esc(p.customerInfo.company) : ''}</dd><dt>Booking</dt><dd>${p.bookingId}</dd><dt>Type</dt><dd>${TYPES[p.type]}</dd><dt>Mode</dt><dd>${p.mode}</dd><dt>Reference</dt><dd>${Fmt.esc(p.reference || '—')}</dd></dl>
    <div class="sum-row total mt-3"><span>Amount received</span><span>${Fmt.money(p.amount)}</span></div>
    <div class="sum-row"><span>Booking total</span><span>${Fmt.money(p.booking.total)}</span></div><div class="sum-row"><span>Balance outstanding</span><span>${Fmt.money(p.booking.outstanding)}</span></div></div>`;
  function print(p) {
    const w = window.open('', '_blank', 'width=480,height=640'); if (!w) { Ui.toast('Allow pop-ups to print', 'error'); return; }
    w.document.write(`<html><head><title>${p.id}</title><style>body{font-family:Arial,sans-serif;padding:24px;font-size:13px;color:#111}h2{margin:0}.c{text-align:center;margin-bottom:14px}table{width:100%;border-collapse:collapse}td{padding:6px 0;border-bottom:1px solid #eee}td:last-child{text-align:right;font-weight:600}.t td{font-size:15px;border-top:2px solid #111}.f{margin-top:30px;text-align:center;color:#666;font-size:11px}</style></head><body>
      <div class="c"><h2>Equipment Rental</h2><div>Payment receipt</div></div><table>
      <tr><td>Receipt no.</td><td>${p.id}</td></tr><tr><td>Date</td><td>${Fmt.date(p.date)}</td></tr><tr><td>Customer</td><td>${Fmt.esc(p.customerInfo.name)}</td></tr><tr><td>Booking</td><td>${p.bookingId}</td></tr><tr><td>Type</td><td>${TYPES[p.type]}</td></tr><tr><td>Mode</td><td>${p.mode}</td></tr><tr><td>Reference</td><td>${Fmt.esc(p.reference || '—')}</td></tr>
      <tr class="t"><td>Amount received</td><td>${Fmt.money(p.amount)}</td></tr><tr><td>Booking total</td><td>${Fmt.money(p.booking.total)}</td></tr><tr><td>Balance outstanding</td><td>${Fmt.money(p.booking.outstanding)}</td></tr></table>
      <div class="f">Computer generated receipt</div><script>window.onload=function(){window.print()}<\/script></body></html>`); w.document.close();
  }
  const del = id => Ui.confirm({ title: 'Delete payment', message: `Delete payment <b>${id}</b>? Booking balances will be recalculated.`, onOk: async () => { await Api.payments.remove(id); Ui.toast('Payment deleted'); load(); } });
  g('add').onclick = add; g('q').oninput = Ui.debounce(e => { st.q = e.target.value.trim(); st.page = 1; load(); });
  g('typ').onchange = e => { st.type = e.target.value; st.page = 1; load(); };
  g('rst').onclick = () => { Object.assign(st, { q: '', type: '', page: 1 }); g('q').value = g('typ').value = ''; load(); };
  load();
})();
