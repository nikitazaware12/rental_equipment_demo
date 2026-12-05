if (App.init({ page: 'operations', title: 'Dispatch & Return' })) (() => {
  const g = id => document.getElementById(id), today = Api.util.today();
  const st = { tab: '', q: '', page: 1, size: 10, flash: null };
  const tabs = [['', 'All'], ['CONFIRMED', 'Ready to dispatch'], ['DISPATCHED', 'On rent / Return'], ['RETURNED', 'Completed']];
  document.getElementById('page').innerHTML = `
  <div class="flex flex-wrap items-start justify-between gap-4 mb-6">
    <div><div class="text-[11px] font-semibold tracking-wide uppercase text-primary">Rentals</div><h1 class="text-[22px] font-bold tracking-tight text-gray-900">Dispatch &amp; Return</h1>
      <p class="text-[13px] text-gray-500">Hand over booked equipment and receive it back. Late and damage charges are calculated here.</p></div>
    <div class="searchbox">${Icon('search', 14)}<input id="q" class="form-input" placeholder="Search booking or customer…" autocomplete="off"></div></div>
  <div class="panel"><div class="tabs px-3" id="tabs">${tabs.map(([k, l]) => `<button class="tab ${k === st.tab ? 'active' : ''}" data-t="${k}">${l}</button>`).join('')}</div>
    <div class="overflow-x-auto"><table class="tbl"><thead><tr><th>Booking</th><th>Customer</th><th>Equipment</th><th>Period</th><th>Status</th><th class="r">Action</th></tr></thead><tbody id="rows"></tbody></table></div><div id="pg"></div></div>`;
  async function load() {
    const r = await Api.bookings.list({ q: st.q, status: st.tab, page: st.page, size: st.size });
    g('rows').innerHTML = r.items.length ? r.items.map(b => `<tr data-id="${b.id}" class="${b.id === st.flash ? 'row-flash' : ''}"><td class="cell-main">${b.id}</td><td><div class="cell-main">${Fmt.esc(b.customer)}</div><div class="cell-sub">${Fmt.esc(b.company)}</div></td>
      <td class="text-[11.5px]">${b.items.length} item${b.items.length > 1 ? 's' : ''}<div class="cell-sub">${b.items.reduce((s, i) => s + i.qty, 0)} units</div></td>
      <td>${Fmt.date(b.startDate)} – ${Fmt.date(b.endDate)}${b.dispatchDate ? `<div class="cell-sub">Dispatched ${Fmt.date(b.dispatchDate)}${b.returnDate ? ' · Returned ' + Fmt.date(b.returnDate) : ''}</div>` : ''}</td><td>${Ui.bookingStatus(b)}</td>
      <td class="r">${b.status === 'CONFIRMED' ? `<button class="btn btn-primary !py-1.5 !text-xs" data-go="d">${Icon('truck', 14)}Dispatch</button>` : b.status === 'DISPATCHED' ? `<button class="btn btn-primary !py-1.5 !text-xs" data-go="r">${Icon('undo', 14)}Receive return</button>` : b.status === 'RETURNED' ? `<span class="cell-sub">Late ${Fmt.money(b.lateCharges)} · Damage ${Fmt.money(b.damageCharges)}</span>` : `<span class="cell-sub">Cancelled</span>`}</td></tr>`).join('') : `<tr><td colspan="6" class="empty">No bookings here yet</td></tr>`;
    g('rows').querySelectorAll('[data-go]').forEach(b => b.onclick = () => (b.dataset.go === 'd' ? dispatch : ret)(b.closest('tr').dataset.id));
    g('pg').innerHTML = ''; g('pg').appendChild(Ui.pager(r, p => { st.page = p; load(); }, s => { st.size = s; st.page = 1; load(); }));
  }
  /* after dispatch / return the booking must not vanish: switch to "All" so it stays in the list with its new status */
  function showAll(id) {
    st.flash = id; st.tab = ''; st.page = 1; st.q = ''; g('q').value = '';
    g('tabs').querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x.dataset.t === ''));
    load();
  }
  async function dispatch(id) {
    const b = await Api.bookings.get(id);
    Ui.modal({ title: 'Dispatch ' + b.id, saveText: 'Confirm dispatch', width: 'max-w-xl', body: `
      <p class="text-sm text-gray-600 mb-4">${Fmt.esc(b.customer)} · ${Fmt.date(b.startDate)} – ${Fmt.date(b.endDate)}</p>
      <div class="border border-gray-200 rounded-lg overflow-hidden mb-4"><table class="tbl"><thead><tr><th>Equipment</th><th class="r">Qty to hand over</th></tr></thead><tbody>${b.items.map(i => `<tr><td class="cell-main">${Fmt.esc(i.equipment.name)}</td><td class="r">${i.qty}</td></tr>`).join('')}</tbody></table></div>
      <div class="grid gap-4">${Ui.field('Actual dispatch date', `<input type="date" id="dd" class="form-input" max="${today}" value="${today}">`, { req: 1 })}${Ui.field('Remarks', `<textarea id="dr" class="form-input" rows="2" placeholder="Vehicle no., driver, condition at handover…"></textarea>`)}</div>`,
      onSave: async el => { await Api.ops.dispatch({ id, date: el.querySelector('#dd').value, remarks: el.querySelector('#dr').value }); Ui.toast('Equipment dispatched'); showAll(id); } });
  }
  async function ret(id) {
    const b = await Api.bookings.get(id), pend = b.items.filter(i => i.dispatchedQty - i.returnedQty > 0);
    const el = Ui.modal({ title: 'Receive return – ' + b.id, saveText: 'Save return', width: 'max-w-4xl', onSave: async m => { await Api.ops.returnItems({ id, date: m.querySelector('#rd').value, remarks: m.querySelector('#rr').value, lines: [...m.querySelectorAll('tr[data-e]')].map(tr => ({ equipmentId: +tr.dataset.e, returnedQty: tr.querySelector('[data-f=q]').value, condition: tr.querySelector('[data-f=c]').value, damageCharge: tr.querySelector('[data-f=dmg]').value })) }); Ui.toast('Return recorded'); showAll(id); }, body: `
      <div class="grid sm:grid-cols-3 gap-4 mb-4">${Ui.field('Actual return date', `<input type="date" id="rd" class="form-input" min="${b.dispatchDate}" max="${today}" value="${today}">`, { req: 1 })}
        <div><div class="form-label">Booked until</div><div class="text-sm font-semibold pt-2">${Fmt.date(b.endDate)}</div></div><div><div class="form-label">Late days</div><div class="text-sm font-semibold pt-2" id="ld">0</div></div></div>
      <div class="border border-gray-200 rounded-lg overflow-x-auto mb-4"><table class="tbl"><thead><tr><th>Equipment</th><th class="r">Still out</th><th style="width:100px">Returned qty</th><th style="width:140px">Condition</th><th style="width:130px">Damage charge ₹</th><th class="r">Late charge</th></tr></thead><tbody>
      ${pend.map(i => { const out = i.dispatchedQty - i.returnedQty; return `<tr data-e="${i.equipmentId}" data-rate="${i.rate}" data-out="${out}"><td><div class="cell-main">${Fmt.esc(i.equipment.name)}</div><div class="cell-sub">${Fmt.money(i.rate)}/day (booked rate)</div></td><td class="r font-semibold">${out}</td>
        <td><input type="number" min="0" max="${out}" step="1" class="form-input" data-f="q" value="${out}"></td><td><select class="form-input" data-f="c"><option value="GOOD">Good</option><option value="DAMAGED">Damaged</option></select></td>
        <td><input type="number" min="0" class="form-input" data-f="dmg" value="0" disabled></td><td class="r" data-c="late">₹0</td></tr>`; }).join('')}</tbody></table></div>
      ${Ui.field('Remarks', `<textarea id="rr" class="form-input" rows="2" placeholder="Condition notes…"></textarea>`)}
      <div class="grid sm:grid-cols-2 gap-3 mt-4"><div class="note">Good units go back to stock. <b>Damaged units move to Maintenance</b> and cannot be rented until fixed.</div><div class="bg-gray-50 border border-gray-200 rounded-lg p-3 text-sm"><div class="sum-row"><span>Late charges (this return)</span><span id="t_late">₹0</span></div><div class="sum-row"><span>Damage charges</span><span id="t_dmg">₹0</span></div></div></div>` });
    const calc = () => {
      const rd = el.querySelector('#rd').value, late = rd ? Api.ops.lateDays(b.endDate, rd) : 0; let tl = 0, td = 0; el.querySelector('#ld').textContent = late;
      el.querySelectorAll('tr[data-e]').forEach(tr => { const q = +tr.querySelector('[data-f=q]').value || 0, c = late * tr.dataset.rate * q; tl += c; td += +tr.querySelector('[data-f=dmg]').value || 0; tr.querySelector('[data-c=late]').textContent = Fmt.money(c); });
      el.querySelector('#t_late').textContent = Fmt.money(tl); el.querySelector('#t_dmg').textContent = Fmt.money(td);
    };
    el.querySelectorAll('tr[data-e]').forEach(tr => { tr.querySelector('[data-f=c]').onchange = e => { const d = tr.querySelector('[data-f=dmg]'); d.disabled = e.target.value === 'GOOD'; if (d.disabled) d.value = 0; calc(); }; tr.querySelector('[data-f=q]').oninput = calc; tr.querySelector('[data-f=dmg]').oninput = calc; });
    el.querySelector('#rd').onchange = calc; calc();
  }
  g('tabs').querySelectorAll('.tab').forEach(t => t.onclick = () => { st.tab = t.dataset.t; st.page = 1; g('tabs').querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x === t)); load(); });
  g('q').oninput = Ui.debounce(e => { st.q = e.target.value.trim(); st.page = 1; load(); });
  load();
})();
