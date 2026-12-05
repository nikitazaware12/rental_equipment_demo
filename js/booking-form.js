if (App.init({ page: 'bookings', title: 'Booking' })) (async () => {
  const id = new URLSearchParams(location.search).get('id'), g = x => document.getElementById(x), today = Api.util.today();
  const [custs, eqs] = await Promise.all([Api.customers.all(), Api.equipment.all()]);
  const ex = id ? await Api.bookings.get(id) : null;
  if (ex && ex.status !== 'CONFIRMED') { Ui.toast('Only bookings not yet dispatched can be edited', 'error'); setTimeout(() => location.href = 'bookings.html', 1200); return; }
  const active = eqs.filter(e => e.active);
  document.getElementById('page').innerHTML = `
  <div class="flex flex-wrap items-start justify-between gap-4 mb-6">
    <div><div class="text-[11px] font-semibold tracking-wide uppercase text-primary">Rentals</div><h1 class="text-[22px] font-bold tracking-tight text-gray-900">${ex ? 'Edit booking ' + ex.id : 'New booking'}</h1>
      <p class="text-[13px] text-gray-500">Choose customer, dates and equipment. Availability is checked for the selected dates.</p></div>
    <a href="bookings.html" class="btn btn-outline">Back to bookings</a></div>
  <div class="grid lg:grid-cols-3 gap-5">
    <div class="lg:col-span-2 space-y-5">
      <div class="panel"><div class="panel-head"><div class="panel-title">Customer &amp; dates</div></div><div class="p-5 grid sm:grid-cols-3 gap-4">
        <div class="sm:col-span-3">${Ui.field('Customer', `<select class="form-input" id="cus"><option value="">Select customer…</option>${custs.map(c => `<option value="${c.id}">${Fmt.esc(c.name)} — ${Fmt.esc(c.company || c.mobile)}</option>`).join('')}</select>`, { req: 1 })}</div>
        ${Ui.field('Booking ID', `<input class="form-input" disabled value="${ex ? ex.id : 'Auto-generated'}">`)}
        ${Ui.field('Start date', `<input type="date" class="form-input" id="sd" min="${ex ? '' : today}">`, { req: 1 })}
        ${Ui.field('End date', `<input type="date" class="form-input" id="ed" min="${today}">`, { req: 1 })}</div></div>
      <div class="panel"><div class="panel-head"><div class="panel-title">Equipment</div><button class="btn btn-outline !py-1.5 !text-xs" id="addrow">${Icon('plus', 14, 2.5)}Add equipment</button></div>
        <div class="overflow-x-auto"><table class="tbl"><thead><tr><th style="min-width:200px">Equipment</th><th class="r">Rate / day</th><th class="r">Free for dates</th><th style="width:100px">Qty</th><th class="r">Amount</th><th></th></tr></thead><tbody id="items"></tbody></table></div></div>
    </div>
    <div class="space-y-5">
      <div class="panel"><div class="panel-head"><div class="panel-title">Charges</div></div><div class="p-5 space-y-4">
        ${Ui.field('Discount (%)', `<input type="number" class="form-input" id="disc" min="0" max="100" value="0">`)}
        ${Ui.field('Security deposit (₹)', `<input type="number" class="form-input" id="dep" min="0" value="0">`, { hint: 'Refundable. Record the actual receipt on the Payments page.' })}
        ${Ui.field('Remarks', `<textarea class="form-input" id="rem" rows="2"></textarea>`)}
        <div class="pt-2"><div class="sum-row"><span>Duration</span><span id="s_days">—</span></div><div class="sum-row"><span>Subtotal</span><span id="s_sub">₹0</span></div><div class="sum-row"><span>Discount</span><span id="s_disc">₹0</span></div><div class="sum-row total"><span>Rental total</span><span id="s_tot">₹0</span></div></div>
        <div class="field-error hidden" id="err"></div>
        <button class="btn btn-primary w-full" id="save">${ex ? 'Update booking' : 'Confirm booking'}</button></div></div>
    </div></div>`;
  const rows = []; // {eqId, qty}
  const avail = {}; // rowKey -> number
  let rid = 0;
  const dates = () => ({ s: g('sd').value, e: g('ed').value });
  const validDates = () => { const { s, e } = dates(); return s && e && e >= s; };
  function addRow(eqId = '', qty = 1) { rows.push({ k: ++rid, eqId, qty }); draw(); }
  function draw() {
    g('items').innerHTML = rows.map(r => `<tr data-k="${r.k}"><td><select class="form-input" data-f="eq"><option value="">Select equipment…</option>${active.map(e => `<option value="${e.id}" ${e.id == r.eqId ? 'selected' : ''}>${Fmt.esc(e.name)} (${e.code})</option>`).join('')}</select></td>
      <td class="r" data-c="rate">—</td><td class="r" data-c="av">—</td><td style="min-width:90px"><input type="number" min="1" step="1" class="form-input" data-f="qty" value="${r.qty}"></td><td class="r" data-c="amt">₹0</td>
      <td class="r"><button class="btn-icon danger" data-f="del" title="Remove">${Icon('trash', 15)}</button></td></tr>`).join('') || '<tr><td colspan="6" class="empty">Click “Add equipment” to start</td></tr>';
    g('items').querySelectorAll('tr[data-k]').forEach(tr => {
      const r = rows.find(x => x.k == tr.dataset.k);
      tr.querySelector('[data-f=eq]').onchange = e => { r.eqId = e.target.value; refresh(); };
      tr.querySelector('[data-f=qty]').oninput = e => { r.qty = e.target.value; summary(); markQty(); };
      tr.querySelector('[data-f=del]').onclick = () => { rows.splice(rows.indexOf(r), 1); draw(); };
    });
    refresh();
  }
  async function refresh() {
    if (validDates()) { const { s, e } = dates(); await Promise.all(rows.map(async r => { avail[r.k] = r.eqId ? await Api.equipment.availability(+r.eqId, s, e, id) : null; })); }
    g('items').querySelectorAll('tr[data-k]').forEach(tr => {
      const r = rows.find(x => x.k == tr.dataset.k), e = eqs.find(x => x.id == r.eqId), a = avail[r.k];
      const rate = e ? (ex && ex.items.find(i => i.equipmentId === e.id) ? ex.items.find(i => i.equipmentId === e.id).rate : e.dailyRate) : null; r.rate = rate;
      tr.querySelector('[data-c=rate]').textContent = rate ? Fmt.money(rate) : '—';
      tr.querySelector('[data-c=av]').innerHTML = !e ? '—' : !validDates() ? '<span class="text-gray-400 text-[11px]">pick dates</span>' : `<span class="font-semibold ${a === 0 ? 'text-red-600' : ''}">${a}</span>`;
    });
    markQty(); summary();
  }
  function markQty() {
    g('items').querySelectorAll('tr[data-k]').forEach(tr => { const r = rows.find(x => x.k == tr.dataset.k), a = avail[r.k]; tr.querySelector('[data-f=qty]').classList.toggle('invalid', a != null && validDates() && (+r.qty > a || +r.qty < 1)); });
  }
  function summary() {
    const { s, e } = dates(), d = validDates() ? Api.util.days(s, e) : 0;
    const sub = rows.reduce((t, r) => t + (r.rate && +r.qty > 0 ? r.rate * r.qty * d : 0), 0), pct = Math.min(100, Math.max(0, +g('disc').value || 0)), dis = sub * pct / 100;
    g('s_days').textContent = d ? d + (d > 1 ? ' days' : ' day') : '—'; g('s_sub').textContent = Fmt.money(sub); g('s_disc').textContent = '− ' + Fmt.money(dis); g('s_tot').textContent = Fmt.money(sub - dis);
    g('items').querySelectorAll('tr[data-k]').forEach(tr => { const r = rows.find(x => x.k == tr.dataset.k); tr.querySelector('[data-c=amt]').textContent = Fmt.money(r.rate && +r.qty > 0 ? r.rate * r.qty * d : 0); });
  }
  g('sd').onchange = () => { if (g('ed').value && g('ed').value < g('sd').value) g('ed').value = g('sd').value; g('ed').min = g('sd').value || today; refresh(); };
  g('ed').onchange = refresh; g('disc').oninput = summary; g('addrow').onclick = () => addRow();
  if (ex) { g('cus').value = ex.customerId; g('sd').value = ex.startDate; g('ed').value = ex.endDate; g('disc').value = ex.discountPct; g('dep').value = ex.deposit; g('rem').value = ex.remarks; ex.items.forEach(i => rows.push({ k: ++rid, eqId: i.equipmentId, qty: i.qty })); draw(); } else addRow();
  g('save').onclick = async () => {
    const box = g('err'); box.classList.add('hidden'); g('save').disabled = true;
    try {
      const b = await Api.bookings.save({ id: ex && ex.id, customerId: g('cus').value, startDate: g('sd').value, endDate: g('ed').value, discountPct: g('disc').value, deposit: g('dep').value, remarks: g('rem').value, items: rows.filter(r => r.eqId).map(r => ({ equipmentId: +r.eqId, qty: r.qty })) });
      Ui.toast('Booking ' + b.id + (ex ? ' updated' : ' created')); setTimeout(() => location.href = 'bookings.html', 700);
    } catch (e) { box.textContent = e.message; box.classList.remove('hidden'); g('save').disabled = false; }
  };
})();
