if (App.init({ page: 'customers', title: 'Customers' })) (() => {
  const admin = Api.isAdmin(), st = { q: '', filter: '', page: 1, size: 10 };
  document.getElementById('page').innerHTML = `
  <div class="flex flex-wrap items-start justify-between gap-4 mb-6">
    <div><div class="text-[11px] font-semibold tracking-wide uppercase text-primary">Masters</div><h1 class="text-[22px] font-bold tracking-tight text-gray-900">Customers</h1>
      <p class="text-[13px] text-gray-500">Customer records and their rental history.</p></div>
    <div class="flex gap-3 flex-wrap items-center"><div class="searchbox">${Icon('search', 14)}<input id="q" class="form-input" placeholder="Search name, company, mobile, ID…" autocomplete="off"></div>
      <button class="btn btn-primary" id="add">${Icon('plus', 16, 2.5)}Add Customer</button></div></div>
  <div class="panel"><div class="panel-head"><div class="panel-title">All customers <span class="count-pill" id="cnt">0</span></div>
    <div class="flex items-center gap-2 flex-wrap"><select id="flt" class="mini-select"><option value="">All customers</option><option value="active">With active bookings</option><option value="due">With outstanding payment</option><option value="new">Registered last 30 days</option></select>
      <button class="btn btn-outline !py-1.5 !text-xs" id="rst">${Icon('reset', 13)}Reset</button></div></div>
    <div class="overflow-x-auto"><table class="tbl"><thead><tr><th>ID</th><th>Customer</th><th>Mobile</th><th>Email</th><th>Registered</th><th class="r">Outstanding</th><th class="r">Actions</th></tr></thead><tbody id="rows"></tbody></table></div><div id="pg"></div></div>`;
  const g = id => document.getElementById(id);

  async function load() {
    const r = await Api.customers.list(st); g('cnt').textContent = r.total;
    g('rows').innerHTML = r.items.length ? r.items.map(c => `<tr data-id="${c.id}"><td class="cell-sub !text-gray-600 font-medium">${c.id}</td>
      <td><div class="cell-main">${Fmt.esc(c.name)}</div><div class="cell-sub">${Fmt.esc(c.company || '—')}</div></td><td>${c.mobile}</td><td>${Fmt.esc(c.email || '—')}</td><td>${Fmt.date(c.registeredOn)}</td>
      <td class="r ${c.outstanding > 0 ? 'text-red-600 font-semibold' : ''}">${Fmt.money(c.outstanding)}</td><td>${Ui.actions({ view: 1, edit: 1, del: admin })}</td></tr>`).join('') : '<tr><td colspan="7" class="empty">No customers found</td></tr>';
    g('rows').querySelectorAll('tr[data-id]').forEach(tr => tr.querySelectorAll('[data-act]').forEach(b => b.onclick = () => ({ view, edit, del }[b.dataset.act])(tr.dataset.id)));
    g('pg').innerHTML = ''; g('pg').appendChild(Ui.pager(r, p => { st.page = p; load(); }, s => { st.size = s; st.page = 1; load(); }));
  }
  const form = c => `<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
    ${Ui.field('Customer ID', `<input class="form-input" disabled value="${c.id || 'Auto-generated'}">`)}
    ${Ui.field('Name', `<input class="form-input" id="f_name" value="${Fmt.esc(c.name)}">`, { req: 1 })}
    ${Ui.field('Company', `<input class="form-input" id="f_company" value="${Fmt.esc(c.company)}">`)}
    ${Ui.field('Mobile', `<input class="form-input" id="f_mobile" maxlength="10" inputmode="numeric" value="${Fmt.esc(c.mobile)}">`, { req: 1, hint: '10 digits' })}
    ${Ui.field('Email', `<input class="form-input" id="f_email" type="email" value="${Fmt.esc(c.email)}">`)}
    ${Ui.field('Registration date', `<input class="form-input" disabled value="${Fmt.date(c.registeredOn || Api.util.today())}">`)}
    <div class="sm:col-span-2">${Ui.field('Address', `<textarea class="form-input" id="f_address" rows="2">${Fmt.esc(c.address)}</textarea>`)}</div></div>`;
  const read = (el, id) => ({ id, name: el.querySelector('#f_name').value.trim(), company: el.querySelector('#f_company').value.trim(), mobile: el.querySelector('#f_mobile').value.trim(), email: el.querySelector('#f_email').value.trim(), address: el.querySelector('#f_address').value.trim() });
  g('add').onclick = () => Ui.modal({ title: 'Add Customer', body: form({}), onSave: async el => { await Api.customers.save(read(el)); Ui.toast('Customer added'); load(); } });
  async function edit(id) { const c = await Api.customers.get(id); Ui.modal({ title: 'Edit Customer', body: form(c), onSave: async el => { await Api.customers.save({ ...c, ...read(el, id) }); Ui.toast('Customer updated'); load(); } }); }
  async function view(id) {
    const c = await Api.customers.get(id);
    Ui.modal({ title: 'Customer details', width: 'max-w-3xl', hideFooter: 1, cancelText: 'Close', body: `
      <dl class="kv mb-5"><dt>ID</dt><dd>${c.id}</dd><dt>Name</dt><dd>${Fmt.esc(c.name)}</dd><dt>Company</dt><dd>${Fmt.esc(c.company || '—')}</dd><dt>Mobile</dt><dd>${c.mobile}</dd><dt>Email</dt><dd>${Fmt.esc(c.email || '—')}</dd><dt>Address</dt><dd>${Fmt.esc(c.address || '—')}</dd><dt>Registered</dt><dd>${Fmt.date(c.registeredOn)}</dd></dl>
      <div class="font-bold text-sm mb-2">Rental history</div>
      <div class="border border-gray-200 rounded-lg overflow-x-auto"><table class="tbl"><thead><tr><th>Booking</th><th>Period</th><th>Status</th><th class="r">Total</th><th class="r">Balance</th></tr></thead><tbody>${c.history.length ? c.history.map(b => `<tr><td class="cell-main">${b.id}</td><td>${Fmt.date(b.startDate)} – ${Fmt.date(b.endDate)}</td><td>${Ui.bookingStatus(b)}</td><td class="r">${Fmt.money(b.total)}</td><td class="r">${Fmt.money(b.outstanding)}</td></tr>`).join('') : '<tr><td colspan="5" class="empty">No rentals yet</td></tr>'}</tbody></table></div>` });
  }
  function del(id) { Ui.confirm({ title: 'Delete customer', message: 'Delete this customer? This cannot be undone.', onOk: async () => { await Api.customers.remove(id); Ui.toast('Customer deleted'); load(); } }); }
  g('q').oninput = Ui.debounce(e => { st.q = e.target.value.trim(); st.page = 1; load(); });
  g('flt').onchange = e => { st.filter = e.target.value; st.page = 1; load(); };
  g('rst').onclick = () => { st.q = st.filter = ''; st.page = 1; g('q').value = ''; g('flt').value = ''; load(); };
  load();
})();
