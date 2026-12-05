if (App.init({ page: 'bookings', title: 'Bookings' })) (async () => {
  const st = { q: '', status: '', customerId: '', page: 1, size: 10 }, g = id => document.getElementById(id);
  const custs = await Api.customers.all();
  document.getElementById('page').innerHTML = `
  <div class="flex flex-wrap items-start justify-between gap-4 mb-6">
    <div><div class="text-[11px] font-semibold tracking-wide uppercase text-primary">Rentals</div><h1 class="text-[22px] font-bold tracking-tight text-gray-900">Bookings</h1>
      <p class="text-[13px] text-gray-500">Create rental bookings and follow them from confirmation to return.</p></div>
    <div class="flex gap-3 flex-wrap items-center"><div class="searchbox">${Icon('search', 14)}<input id="q" class="form-input" placeholder="Search booking ID or customer…" autocomplete="off"></div>
      <a href="booking-form.html" class="btn btn-primary">${Icon('plus', 16, 2.5)}New Booking</a></div></div>
  <div class="panel"><div class="panel-head"><div class="panel-title">All bookings <span class="count-pill" id="cnt">0</span></div>
    <div class="flex items-center gap-2 flex-wrap">
      <select id="sts" class="mini-select"><option value="">All status</option><option value="CONFIRMED">Confirmed</option><option value="DISPATCHED">On rent</option><option value="OVERDUE">Overdue</option><option value="RETURNED">Returned</option><option value="CANCELLED">Cancelled</option></select>
      <select id="cus" class="mini-select"><option value="">All customers</option>${custs.map(c => `<option value="${c.id}">${Fmt.esc(c.name)}</option>`).join('')}</select>
      <button class="btn btn-outline !py-1.5 !text-xs" id="rst">${Icon('reset', 13)}Reset</button></div></div>
    <div class="overflow-x-auto"><table class="tbl"><thead><tr><th>Booking ID</th><th>Customer</th><th>Rental period</th><th class="r">Items</th><th class="r">Total</th><th class="r">Balance</th><th>Status</th><th>Payment</th><th class="r">Actions</th></tr></thead><tbody id="rows"></tbody></table></div><div id="pg"></div></div>`;
  async function load() {
    const r = await Api.bookings.list(st); g('cnt').textContent = r.total;
    g('rows').innerHTML = r.items.length ? r.items.map(b => { const open = b.status === 'CONFIRMED'; return `<tr data-id="${b.id}"><td class="cell-main">${b.id}</td><td><div class="cell-main">${Fmt.esc(b.customer)}</div><div class="cell-sub">${Fmt.esc(b.company)}</div></td>
      <td>${Fmt.date(b.startDate)} – ${Fmt.date(b.endDate)}<div class="cell-sub">${b.days} day${b.days > 1 ? 's' : ''}</div></td><td class="r">${b.items.length}</td><td class="r">${Fmt.money(b.total)}</td>
      <td class="r ${b.outstanding > 0 ? 'text-red-600 font-semibold' : ''}">${Fmt.money(b.outstanding)}</td><td>${Ui.bookingStatus(b)}</td><td>${Ui.payStatus(b.paymentStatus)}</td>
      <td>${Ui.actions({ view: 1, edit: 1, editOff: !open && 'Only confirmed (not yet dispatched) bookings can be edited', del: 'cancel', delOff: !open && 'Only confirmed (not yet dispatched) bookings can be cancelled' })}</td></tr>`; }).join('') : '<tr><td colspan="9" class="empty">No bookings found</td></tr>';
    g('rows').querySelectorAll('tr[data-id]').forEach(tr => tr.querySelectorAll('[data-act]').forEach(b => b.onclick = () => ({ view, edit: id => location.href = 'booking-form.html?id=' + id, del: cancel }[b.dataset.act])(tr.dataset.id)));
    g('pg').innerHTML = ''; g('pg').appendChild(Ui.pager(r, p => { st.page = p; load(); }, s => { st.size = s; st.page = 1; load(); }));
  }
  async function view(id) {
    const b = await Api.bookings.get(id), c = await Api.customers.get(b.customerId);
    Ui.modal({ title: 'Booking ' + b.id, width: 'max-w-4xl', hideFooter: 1, body: `
      <div class="flex flex-wrap gap-2 mb-4">${Ui.bookingStatus(b)} ${Ui.payStatus(b.paymentStatus)}</div>
      <div class="grid sm:grid-cols-2 gap-5 mb-5">
        <dl class="kv"><dt>Customer</dt><dd>${Fmt.esc(c.name)}</dd><dt>Company</dt><dd>${Fmt.esc(c.company || '—')}</dd><dt>Mobile</dt><dd>${c.mobile}</dd><dt>Period</dt><dd>${Fmt.date(b.startDate)} – ${Fmt.date(b.endDate)} (${b.days} d)</dd><dt>Dispatched</dt><dd>${Fmt.date(b.dispatchDate)}</dd><dt>Returned</dt><dd>${Fmt.date(b.returnDate)}</dd></dl>
        <div class="bg-gray-50 border border-gray-200 rounded-lg p-4"><div class="sum-row"><span>Subtotal</span><span>${Fmt.money(b.subtotal)}</span></div><div class="sum-row"><span>Discount (${b.discountPct}%)</span><span>− ${Fmt.money(b.discount)}</span></div>
        <div class="sum-row"><span>Late charges</span><span>${Fmt.money(b.lateCharges)}</span></div><div class="sum-row"><span>Damage charges</span><span>${Fmt.money(b.damageCharges)}</span></div><div class="sum-row total"><span>Total</span><span>${Fmt.money(b.total)}</span></div>
        <div class="sum-row"><span>Paid</span><span>${Fmt.money(b.paid)}</span></div><div class="sum-row"><span>Deposit applied</span><span>${Fmt.money(b.depositApplied)}</span></div><div class="sum-row font-semibold"><span>Outstanding</span><span>${Fmt.money(b.outstanding)}</span></div>
        <div class="sum-row"><span>Deposit held</span><span>${Fmt.money(b.depositBalance)}</span></div></div></div>
      <div class="font-bold text-sm mb-2">Equipment</div>
      <div class="border border-gray-200 rounded-lg overflow-x-auto mb-5"><table class="tbl"><thead><tr><th>Equipment</th><th class="r">Rate/day</th><th class="r">Qty</th><th class="r">Dispatched</th><th class="r">Returned</th><th class="r">Amount</th></tr></thead><tbody>${b.items.map(i => `<tr><td class="cell-main">${Fmt.esc(i.equipment.name)}</td><td class="r">${Fmt.money(i.rate)}</td><td class="r">${i.qty}</td><td class="r">${i.dispatchedQty}</td><td class="r">${i.returnedQty}</td><td class="r">${Fmt.money(i.qty * i.rate * b.days)}</td></tr>`).join('')}</tbody></table></div>
      <div class="font-bold text-sm mb-2">Payments</div>
      <div class="border border-gray-200 rounded-lg overflow-x-auto"><table class="tbl"><thead><tr><th>ID</th><th>Date</th><th>Type</th><th>Mode</th><th class="r">Amount</th></tr></thead><tbody>${b.payments.length ? b.payments.map(p => `<tr><td>${p.id}</td><td>${Fmt.date(p.date)}</td><td>${p.type.replace('_', ' ').toLowerCase()}</td><td>${p.mode}</td><td class="r">${Fmt.money(p.amount)}</td></tr>`).join('') : '<tr><td colspan="5" class="empty">No payments yet</td></tr>'}</tbody></table></div>` });
  }
  const cancel = id => Ui.confirm({ title: 'Cancel booking', message: `Cancel booking <b>${id}</b>? Reserved equipment will be released.`, okText: 'Cancel booking', onOk: async () => { await Api.bookings.cancel(id); Ui.toast('Booking cancelled'); load(); } });
  g('q').oninput = Ui.debounce(e => { st.q = e.target.value.trim(); st.page = 1; load(); });
  g('sts').onchange = e => { st.status = e.target.value; st.page = 1; load(); };
  g('cus').onchange = e => { st.customerId = e.target.value; st.page = 1; load(); };
  g('rst').onclick = () => { Object.assign(st, { q: '', status: '', customerId: '', page: 1 }); g('q').value = g('sts').value = g('cus').value = ''; load(); };
  await load();
  const v = new URLSearchParams(location.search).get('view'); if (v) view(v);
})();
