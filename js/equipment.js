if (App.init({ page: 'equipment', title: 'Equipment' })) (() => {
  const admin = Api.isAdmin(), st = { q: '', category: '', status: '', page: 1, size: 10 };
  const g = id => document.getElementById(id);
  document.getElementById('page').innerHTML = `
  <div class="flex flex-wrap items-start justify-between gap-4 mb-6">
    <div><div class="text-[11px] font-semibold tracking-wide uppercase text-primary">Masters</div><h1 class="text-[22px] font-bold tracking-tight text-gray-900">Equipment</h1>
      <p class="text-[13px] text-gray-500">Equipment list, daily rates and how many units are free, rented or in maintenance.</p></div>
    <div class="flex gap-3 flex-wrap items-center"><div class="searchbox">${Icon('search', 14)}<input id="q" class="form-input" placeholder="Search code or name…" autocomplete="off"></div>
      <button class="btn btn-primary" id="add">${Icon('plus', 16, 2.5)}Add Equipment</button></div></div>
  <div class="panel"><div class="panel-head"><div class="panel-title">All equipment <span class="count-pill" id="cnt">0</span></div>
    <div class="flex items-center gap-2 flex-wrap"><select id="cat" class="mini-select"><option value="">All categories</option></select>
      <select id="sts" class="mini-select"><option value="">All status</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="low">Out of stock</option></select>
      <button class="btn btn-outline !py-1.5 !text-xs" id="rst">${Icon('reset', 13)}Reset</button></div></div>
    <div class="overflow-x-auto"><table class="tbl"><thead><tr><th>Code</th><th>Equipment</th><th>Category</th><th class="r">Daily rate</th><th class="r">Total</th><th class="r">Available</th><th class="r">Rented</th><th class="r">Maintenance</th><th>Status</th><th class="r">Actions</th></tr></thead><tbody id="rows"></tbody></table></div><div id="pg"></div></div>`;
  let cache = [], allCats = [];
  async function load() {
    const r = await Api.equipment.list(st); cache = r.items; if (!st.category && !st.q && !st.status) allCats = r.categories; g('cnt').textContent = r.total;
    const cs = g('cat'), cur = st.category; cs.innerHTML = '<option value="">All categories</option>' + r.categories.map(c => `<option ${c === cur ? 'selected' : ''}>${Fmt.esc(c)}</option>`).join('');
    g('rows').innerHTML = r.items.length ? r.items.map(e => `<tr data-id="${e.id}"><td class="font-medium">${e.code}</td><td class="cell-main">${Fmt.esc(e.name)}</td><td>${Fmt.esc(e.category)}</td><td class="r">${Fmt.money(e.dailyRate)}</td>
      <td class="r font-semibold">${e.quantity}</td><td class="r ${e.available === 0 ? 'text-red-600' : ''} font-semibold">${e.available}</td><td class="r">${e.rented}</td><td class="r">${e.maintenance}</td>
      <td>${e.active ? Ui.badge('Active', 'green') : Ui.badge('Inactive', 'gray')}</td><td>${Ui.actions({ view: 1, edit: 1, del: admin })}</td></tr>`).join('') : '<tr><td colspan="10" class="empty">No equipment found</td></tr>';
    g('rows').querySelectorAll('tr[data-id]').forEach(tr => tr.querySelectorAll('[data-act]').forEach(b => b.onclick = () => ({ view, edit, del }[b.dataset.act])(+tr.dataset.id)));
    g('pg').innerHTML = ''; g('pg').appendChild(Ui.pager(r, p => { st.page = p; load(); }, s => { st.size = s; st.page = 1; load(); }));
  }
  const form = e => `<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
    ${Ui.field('Equipment code', `<input class="form-input" id="f_code" value="${Fmt.esc(e.code)}" placeholder="e.g. EQ001">`, { req: 1 })}
    ${Ui.field('Equipment name', `<input class="form-input" id="f_name" value="${Fmt.esc(e.name)}">`, { req: 1 })}
    ${Ui.field('Category', `<input class="form-input" id="f_cat" list="cats" value="${Fmt.esc(e.category)}"><datalist id="cats">${[...new Set([...allCats, ...cache.map(c => c.category)])].map(c => `<option>${Fmt.esc(c)}</option>`).join('')}</datalist>`, { req: 1 })}
    ${Ui.field('Daily rate (₹)', `<input class="form-input" id="f_rate" type="number" min="1" value="${e.dailyRate ?? ''}">`, { req: 1, hint: 'Changing the rate does not change existing bookings' })}
    ${Ui.field('Total quantity', `<input class="form-input" id="f_qty" type="number" min="1" step="1" value="${e.quantity ?? ''}">`, { req: 1 })}
    ${Ui.field('In maintenance (units)', `<input class="form-input" id="f_mt" type="number" min="0" step="1" value="${e.maintenance ?? 0}">`, { hint: 'Units under repair – cannot be rented' })}
    <div class="sm:col-span-2">${Ui.field('Description', `<textarea class="form-input" id="f_desc" rows="2">${Fmt.esc(e.description)}</textarea>`)}</div>
    <label class="flex items-center gap-2 text-sm"><input type="checkbox" id="f_act" ${e.active !== false ? 'checked' : ''} class="accent-[#0f5c5c] w-4 h-4"> Active (available for new bookings)</label></div>`;
  const read = (el, id) => ({ id, code: el.querySelector('#f_code').value.trim(), name: el.querySelector('#f_name').value.trim(), category: el.querySelector('#f_cat').value.trim(), dailyRate: el.querySelector('#f_rate').value, quantity: el.querySelector('#f_qty').value, maintenance: el.querySelector('#f_mt').value, description: el.querySelector('#f_desc').value.trim(), active: el.querySelector('#f_act').checked });
  const check = d => {
    const q = Number(d.quantity), m = d.maintenance === '' || d.maintenance == null ? 0 : Number(d.maintenance), r = Number(d.dailyRate);
    if (!d.code || !d.name || !d.category) throw new Error('Code, name and category are required');
    if (!(r > 0)) throw new Error('Daily rate must be greater than 0');
    if (!Number.isInteger(q) || q < 1) throw new Error('Total quantity must be a whole number, at least 1');
    if (!Number.isInteger(m) || m < 0) throw new Error('Maintenance units cannot be negative');
    if (m > q) throw new Error('Maintenance units cannot be more than the total quantity');
    return d;
  };
  g('add').onclick = () => Ui.modal({ title: 'Add Equipment', body: form({}), onSave: async el => { await Api.equipment.save(check(read(el))); Ui.toast('Equipment added'); load(); } });
  const edit = id => { const e = cache.find(x => x.id === id); Ui.modal({ title: 'Edit Equipment', body: form(e), onSave: async el => { await Api.equipment.save(check({ ...e, ...read(el, id) })); Ui.toast('Equipment updated'); load(); } }); };
  const view = id => { const e = cache.find(x => x.id === id); Ui.modal({ title: 'Equipment details', width: 'max-w-xl', hideFooter: 1, body: `<dl class="kv"><dt>Code</dt><dd>${e.code}</dd><dt>Name</dt><dd>${Fmt.esc(e.name)}</dd><dt>Category</dt><dd>${Fmt.esc(e.category)}</dd><dt>Daily rate</dt><dd>${Fmt.money(e.dailyRate)}</dd><dt>Total</dt><dd>${e.quantity}</dd><dt>Available</dt><dd>${e.available}</dd><dt>Rented</dt><dd>${e.rented}</dd><dt>Maintenance</dt><dd>${e.maintenance}</dd><dt>Status</dt><dd>${e.active ? 'Active' : 'Inactive'}</dd><dt>Description</dt><dd>${Fmt.esc(e.description || '—')}</dd></dl>` }); };
  const del = id => Ui.confirm({ title: 'Delete equipment', message: 'Delete this equipment? If it is used in bookings, mark it Inactive instead.', onOk: async () => { await Api.equipment.remove(id); Ui.toast('Equipment deleted'); load(); } });
  g('q').oninput = Ui.debounce(e => { st.q = e.target.value.trim(); st.page = 1; load(); });
  g('cat').onchange = e => { st.category = e.target.value; st.page = 1; load(); };
  g('sts').onchange = e => { st.status = e.target.value; st.page = 1; load(); };
  g('rst').onclick = () => { Object.assign(st, { q: '', category: '', status: '', page: 1 }); g('q').value = ''; g('sts').value = ''; load(); };
  load();
})();
