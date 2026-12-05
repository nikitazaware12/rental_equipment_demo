if (App.init({ page: 'dashboard', title: 'Dashboard' })) (async () => {
  const $ = document.getElementById('page');
  $.innerHTML = `
  <div class="mb-6"><div class="text-[11px] font-semibold tracking-wide uppercase text-primary">Overview</div>
    <h1 class="text-[22px] font-bold tracking-tight text-gray-900">Dashboard</h1>
    <p class="text-[13px] text-gray-500">Today's equipment position and money summary.</p></div>
  <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-5">
    ${Ui.statCard('box', 'Total equipment', 's_total')}${Ui.statCard('check', 'Available now', 's_avail')}
    ${Ui.statCard('rupee', 'Revenue this month', 's_rev')}${Ui.statCard('clock', 'Outstanding payments', 's_out')}
  </div>
  <div class="grid grid-cols-1 xl:grid-cols-3 gap-4 mb-5">
    <div class="panel xl:col-span-2 flex flex-col"><div class="panel-head"><div class="panel-title">Equipment availability</div><div class="chart-legend"><span><i style="background:#0f5c5c"></i>Available</span><span><i style="background:#e0a526"></i>Rented</span><span><i style="background:#dc2626"></i>Maintenance</span></div></div>
      <div class="p-5 flex-1 flex flex-col justify-center gap-2.5" id="ch_stock"></div></div>
    <div class="panel flex flex-col"><div class="panel-head"><div class="panel-title">Booking status</div></div>
      <div class="p-5 flex-1 flex items-center" id="ch_status"></div></div>
  </div>
  <div class="panel mb-5"><div class="panel-head"><div class="panel-title">Revenue – last 6 months</div><span class="text-[11.5px] text-gray-500">Rent + deposit adjusted to dues</span></div>
    <div class="p-5" id="ch_rev"></div></div>
  <div class="grid grid-cols-1 xl:grid-cols-2 gap-5">
    <div class="panel"><div class="panel-head"><div class="panel-title">Equipment stock</div><a href="equipment.html" class="text-xs font-semibold text-primary hover:underline">Manage equipment</a></div>
      <div class="overflow-x-auto"><table class="tbl"><thead><tr><th>Equipment</th><th class="r">Available</th><th class="r">Rented</th><th class="r">Maintenance</th><th class="r">Total</th></tr></thead><tbody id="stock"></tbody></table></div></div>
    <div class="space-y-5">
      <div class="panel"><div class="panel-head"><div class="panel-title">Overdue returns <span class="count-pill" id="ovc">0</span></div></div>
        <div class="overflow-x-auto"><table class="tbl"><thead><tr><th>Booking</th><th>Customer</th><th>Due date</th><th class="r">Days late</th></tr></thead><tbody id="over"></tbody></table></div></div>
      <div class="panel"><div class="panel-head"><div class="panel-title">Recent bookings</div><a href="bookings.html" class="text-xs font-semibold text-primary hover:underline">View all</a></div>
        <div class="overflow-x-auto"><table class="tbl"><thead><tr><th>Booking</th><th>Customer</th><th>Status</th><th class="r">Amount</th></tr></thead><tbody id="recent"></tbody></table></div></div>
    </div>
  </div>`;
  const d = await Api.dashboard(), g = id => document.getElementById(id), t = Api.util.today();
  g('s_total').textContent = d.totalEquipment; g('s_avail').textContent = d.available; g('s_rev').textContent = Fmt.money(d.monthlyRevenue); g('s_out').textContent = Fmt.money(d.outstanding);
  g('stock').innerHTML = d.stock.map(e => `<tr><td><div class="cell-main">${Fmt.esc(e.name)}</div><div class="cell-sub">${e.code}</div></td><td class="r font-semibold">${e.available}</td><td class="r">${e.rented}</td><td class="r">${e.maintenance}</td><td class="r font-semibold">${e.quantity}</td></tr>`).join('');
  g('ovc').textContent = d.overdue.length;
  g('over').innerHTML = d.overdue.length ? d.overdue.map(b => `<tr><td class="cell-main">${b.id}</td><td>${Fmt.esc(b.customer)}</td><td>${Fmt.date(b.endDate)}</td><td class="r"><span class="badge badge-red">${Api.util.days(b.endDate, t) - 1} d</span></td></tr>`).join('') : '<tr><td colspan="4" class="empty">No overdue returns</td></tr>';
  g('recent').innerHTML = d.recent.map(b => `<tr><td class="cell-main"><a class="hover:underline" href="bookings.html?view=${b.id}">${b.id}</a></td><td>${Fmt.esc(b.customer)}</td><td>${Ui.bookingStatus(b)}</td><td class="r">${Fmt.money(b.total)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">No bookings yet</td></tr>';

  /* ---- charts ---- */
  const C = { avail: '#0f5c5c', rent: '#e0a526', maint: '#dc2626' };
  const maxQty = Math.max(1, ...d.stock.map(e => e.quantity));
  g('ch_stock').innerHTML = d.stock.map(e => `<div class="hbar" title="${Fmt.esc(e.name)}: ${e.available} available, ${e.rented} rented, ${e.maintenance} in maintenance">
    <div class="truncate font-medium text-gray-700">${Fmt.esc(e.name)}</div>
    <div class="hbar-track" style="width:${Math.max(8, e.quantity / maxQty * 100)}%">${[['avail', e.available], ['rent', e.rented], ['maint', e.maintenance]].map(([k, v]) => v ? `<span style="width:${v / e.quantity * 100}%;background:${C[k]}"></span>` : '').join('')}</div>
    <div class="text-right font-semibold text-gray-700">${e.quantity}</div></div>`).join('') || '<div class="empty">No equipment</div>';

  const SC = { Confirmed: '#2f7f86', 'On rent': '#e0a526', Overdue: '#dc2626', Returned: '#16a34a', Cancelled: '#9ca3af' };
  const sEntries = Object.entries(d.bookingStatus), sTotal = sEntries.reduce((x, [, v]) => x + v, 0), R = 52, CI = 2 * Math.PI * R;
  let off = 0;
  const arcs = sEntries.filter(([, v]) => v).map(([k, v]) => { const len = v / sTotal * CI, el = `<circle cx="70" cy="70" r="${R}" fill="none" stroke="${SC[k]}" stroke-width="22" stroke-dasharray="${len} ${CI - len}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"><title>${k}: ${v}</title></circle>`; off += len; return el; }).join('');
  g('ch_status').innerHTML = `<div class="flex flex-wrap items-center justify-center gap-x-6 gap-y-3 w-full"><svg viewBox="0 0 140 140" class="w-28 h-28 shrink-0"><circle cx="70" cy="70" r="${R}" fill="none" stroke="#eef1f4" stroke-width="22"/>${arcs}
    <text x="70" y="68" text-anchor="middle" font-size="24" font-weight="700" fill="#1b2b33">${sTotal}</text><text x="70" y="84" text-anchor="middle" font-size="9" fill="#5d6d76">BOOKINGS</text></svg>
    <ul class="flex-1 min-w-[140px] space-y-1 text-[12.5px]">${sEntries.map(([k, v]) => `<li class="flex items-center justify-between"><span><i class="inline-block w-2.5 h-2.5 rounded-sm mr-2" style="background:${SC[k]}"></i>${k}</span><b>${v}</b></li>`).join('')}</ul></div>`;

  const maxRev = Math.max(1, ...d.revenueTrend.map(m => m.amount)), W = 900, H = 140, L = 40, n = d.revenueTrend.length, step = (W - L * 2) / (n - 1);
  const px = i => L + i * step, py = v => H - v / maxRev * (H - 30), pts = d.revenueTrend.map((m, i) => [px(i), py(m.amount)]);
  const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0] + ' ' + p[1]).join(' ');
  g('ch_rev').innerHTML = `<svg viewBox="0 0 ${W} ${H + 28}" class="w-full h-auto max-h-64" role="img" aria-label="Monthly revenue">
    ${[0, .5, 1].map(f => `<line x1="0" x2="${W}" y1="${py(f * maxRev)}" y2="${py(f * maxRev)}" stroke="#e3e8ec"/>`).join('')}
    <path d="${line} L${px(n - 1)} ${H} L${px(0)} ${H} Z" fill="#0f5c5c" fill-opacity=".08"/>
    <path d="${line}" fill="none" stroke="#0f5c5c" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${d.revenueTrend.map((m, i) => `<g><title>${m.month}: ${Fmt.money(m.amount)}</title><circle cx="${pts[i][0]}" cy="${pts[i][1]}" r="4.5" fill="#fff" stroke="#0f5c5c" stroke-width="2.5"/>
      <text x="${pts[i][0]}" y="${pts[i][1] - 12}" text-anchor="middle" font-size="11" font-weight="600" fill="#374151">${m.amount ? Fmt.money(m.amount) : ''}</text>
      <text x="${pts[i][0]}" y="${H + 20}" text-anchor="middle" font-size="12" fill="#5d6d76">${m.month}</text></g>`).join('')}</svg>`;
})();
