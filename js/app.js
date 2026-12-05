/* app.js – shared shell (sidebar, topbar), icons and UI helpers. No framework. */
const Icon = (() => {
  const p = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    box: '<path d="m21 8-9-5-9 5 9 5 9-5Z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    truck: '<path d="M1 3h15v13H1z"/><path d="M16 8h4l3 3v5h-7z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
    rupee: '<path d="M6 3h12M6 8h12M6 13l8.5 8M6 13h3a4 4 0 0 0 0-8"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z"/><circle cx="12" cy="12" r="3"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M10 11v6M14 11v6"/>',
    left: '<polyline points="15 18 9 12 15 6"/>', right: '<polyline points="9 18 15 12 9 6"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>', bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><path d="M21 12H9"/>',
    wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.4 2.4-2.6-.6-.6-2.6Z"/>',
    check: '<polyline points="20 6 9 17 4 12"/>', clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/>',
    print: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-15-6.7L3 13"/>', reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    eyeoff: '<path d="M17.9 17.9A10.9 10.9 0 0 1 12 20c-7 0-11-8-11-8a18.5 18.5 0 0 1 5.1-5.9M9.9 4.2A9 9 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.2 3.2M1 1l22 22"/>',
    shield: '<path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5Z"/><path d="m9 12 2 2 4-4"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'
  };
  return (n, s = 18, w = 1.8) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${p[n] || ''}</svg>`;
})();

const Fmt = {
  money: n => '₹' + (Math.round((+n || 0) * 100) / 100).toLocaleString('en-IN'),
  date: s => { if (!s) return '—'; const d = new Date(s + 'T00:00:00'); return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }); },
  esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
};

const Ui = {
  badge(text, kind) { return `<span class="badge badge-${kind}">${text}</span>`; },
  bookingStatus(b) {
    if (b.overdue) return Ui.badge('Overdue', 'red');
    return { CONFIRMED: Ui.badge('Confirmed', 'blue'), DISPATCHED: Ui.badge('On rent', 'amber'), RETURNED: Ui.badge('Returned', 'green'), CANCELLED: Ui.badge('Cancelled', 'gray') }[b.status];
  },
  payStatus: s => ({ PAID: Ui.badge('Paid', 'green'), PARTIAL: Ui.badge('Partial', 'amber'), UNPAID: Ui.badge('Unpaid', 'red'), NA: '—' }[s]),
  toast(msg, kind = 'success') {
    let w = document.getElementById('toastWrap');
    if (!w) { w = document.createElement('div'); w.id = 'toastWrap'; w.className = 'fixed bottom-5 right-5 z-[200] flex flex-col gap-2 items-end'; document.body.appendChild(w); }
    const t = document.createElement('div'); t.className = 'toast toast-' + kind; t.textContent = msg; w.appendChild(t); setTimeout(() => t.remove(), 3500);
  },
  /* modal({title, body, width, saveText, saveClass, onSave}) – onSave may throw; message shown inside the modal */
  modal({ title, body, width = 'max-w-2xl', saveText = 'Save', saveClass = 'btn-primary', onSave, hideFooter, cancelText = 'Cancel' }) {
    const el = document.createElement('div'); el.className = 'modal-wrap';
    el.innerHTML = `<div class="modal-bg"></div><div class="modal ${width}">
      <div class="modal-head"><h3>${title}</h3><button type="button" class="icon-btn" data-x>${Icon('x')}</button></div>
      <div class="modal-body">${body}<div class="field-error mt-3 hidden" data-err></div></div>
      ${hideFooter ? '' : `<div class="modal-foot"><button type="button" class="btn btn-outline" data-x>${cancelText}</button>${onSave ? `<button type="button" class="btn ${saveClass}" data-save>${saveText}</button>` : ''}</div>`}</div>`;
    const close = () => { el.remove(); document.removeEventListener('keydown', esc); };
    const esc = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', esc);
    el.querySelectorAll('[data-x]').forEach(b => b.onclick = close); el.querySelector('.modal-bg').onclick = close;
    const sv = el.querySelector('[data-save]');
    if (sv) sv.onclick = async () => {
      const box = el.querySelector('[data-err]'); box.classList.add('hidden'); sv.disabled = true;
      try { await onSave(el); close(); } catch (e) { box.textContent = e.message; box.classList.remove('hidden'); sv.disabled = false; }
    };
    document.body.appendChild(el); const f = el.querySelector('input:not([type=hidden]),select'); if (f) f.focus();
    el.close = close; return el;
  },
  confirm({ title, message, okText = 'Delete', onOk }) {
    return Ui.modal({ title, width: 'max-w-md', saveText: okText, saveClass: 'btn-danger', onSave: onOk,
      body: `<div class="flex gap-3 p-3.5 border border-red-200 bg-red-50 rounded-lg"><div class="w-9 h-9 rounded-full bg-red-100 text-red-600 flex items-center justify-center shrink-0">${Icon('trash', 17)}</div><p class="text-sm text-gray-700">${message}</p></div>` });
  },
  field(label, input, { req, hint } = {}) { return `<div><label class="form-label">${label}${req ? '<span class="req">*</span>' : ''}</label>${input}${hint ? `<div class="form-hint">${hint}</div>` : ''}</div>`; },
  pager({ total, page, size, totalPages }, onPage, onSize) {
    const w = document.createElement('div'); w.className = 'pager';
    const from = total ? (page - 1) * size + 1 : 0, to = Math.min(total, page * size);
    /* 1 … 4 5 6 … 9  (always first, last and the neighbours of the current page) */
    const nums = []; for (let i = 1; i <= totalPages; i++) if (i === 1 || i === totalPages || Math.abs(i - page) <= 1) nums.push(i);
    const items = []; nums.forEach((n, i) => { if (i && n - nums[i - 1] > 1) items.push('…'); items.push(n); });
    const btn = (p, label, dis, cur) => `<button type="button" class="btn-page${cur ? ' current' : ''}" ${dis || cur ? 'disabled' : `data-p="${p}"`} ${cur ? 'aria-current="page"' : ''}>${label}</button>`;
    w.innerHTML = `<div class="pager-info"><span>Showing <b>${from}–${to}</b> of <b>${total}</b></span><select class="mini-select" data-size title="Rows per page">${[10, 25, 50].map(n => `<option value="${n}" ${n === size ? 'selected' : ''}>${n} / page</option>`).join('')}</select></div>
      <div class="pager-nav">${btn(1, Icon('left', 14) + Icon('left', 14).replace('<svg', '<svg style="margin-left:-9px"'), page <= 1)}${btn(page - 1, Icon('left', 14), page <= 1)}${items.map(n => n === '…' ? '<span class="pager-gap">…</span>' : btn(n, n, false, n === page)).join('')}${btn(page + 1, Icon('right', 14), page >= totalPages)}${btn(totalPages, Icon('right', 14) + Icon('right', 14).replace('<svg', '<svg style="margin-left:-9px"'), page >= totalPages)}</div>`;
    w.querySelectorAll('[data-p]').forEach(b => b.onclick = () => onPage(+b.dataset.p)); w.querySelector('[data-size]').onchange = e => onSize(+e.target.value); return w;
  },
  /* Every row gets the same buttons in the same place. A button that does not apply to that row stays visible but disabled (with a reason),
     so View / Edit / Delete line up in all rows. Pass edit/del = 1 to show, editOff/delOff = reason string (or true) to disable. */
  actions({ view, edit, del, editOff, delOff, delLabel }) {
    const b = (act, icon, title, on, off, cls = '') => on ? `<button type="button" class="btn-icon ${cls}" ${off ? `disabled title="${typeof off === 'string' ? off : title + ' not available'}"` : `title="${title}"`} data-act="${act}">${Icon(icon, 15)}</button>` : '';
    return `<div class="actions">${b('view', 'eye', 'View', view)}${b('edit', 'edit', 'Edit', edit, editOff)}${b('del', 'trash', delLabel || (del === 'cancel' ? 'Cancel' : 'Delete'), del, delOff, 'danger')}</div>`;
  },
  debounce(fn, ms = 300) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; },
  statCard(icon, label, id, value = '0') { return `<div class="stat-card"><div class="stat-icon">${Icon(icon, 19)}</div><div class="min-w-0"><div class="stat-label">${label}</div><div class="stat-value" id="${id}">${value}</div></div></div>`; }
};

const NAV = [
  { page: 'dashboard', href: 'dashboard.html', label: 'Dashboard', icon: 'dashboard' },
  { heading: 'Masters' },
  { page: 'customers', href: 'customers.html', label: 'Customers', icon: 'users' },
  { page: 'equipment', href: 'equipment.html', label: 'Equipment', icon: 'box' },
  { heading: 'Rentals' },
  { page: 'bookings', href: 'bookings.html', label: 'Bookings', icon: 'calendar' },
  { page: 'operations', href: 'operations.html', label: 'Dispatch & Return', icon: 'truck' },
  { page: 'payments', href: 'payments.html', label: 'Payments', icon: 'rupee' },
  { heading: 'Admin', adminOnly: true },
  { page: 'users', href: 'users.html', label: 'Users', icon: 'shield', adminOnly: true }
];

const App = {
  init({ page, title }) {
    const s = Api.session(); if (!s) { location.replace('login.html'); return false; }
    const collapsed = (() => { try { return localStorage.getItem('sidebarCollapsed') === 'true'; } catch (e) { return false; } })();
    document.documentElement.classList.add(collapsed ? 'sidebar-collapsed' : 'sidebar-expanded');
    const links = NAV.filter(n => !n.adminOnly || s.role === 'ADMIN').map(n => n.heading ? `<li class="nav-heading">${n.heading}</li>` : `<li><a href="${n.href}" class="nav-link ${n.page === page ? 'active' : ''}" title="${n.label}">${Icon(n.icon, 20)}<span class="nav-label">${n.label}</span></a></li>`).join('');
    const brand = `<a href="dashboard.html" class="brand-link"><img class="brand-logo" src="img/logo-mark.png" alt="Kunash Media"><span class="brand-text">Kunash Media<small>Equipment Rental</small></span></a>`;
    const side = id => `<aside ${id ? `id="${id}"` : 'class="app-sidebar"'}>${id ? '' : ''}${id ? `<div class="sidebar-brand">${brand}</div>` : `<div class="sidebar-brand">${brand}<button class="sidebar-collapse-btn" id="collapse-btn" title="Collapse">${Icon('left')}</button></div>`}<nav class="sidebar-nav"><ul class="nav-list">${links}</ul></nav>${id ? '' : `<div class="sidebar-foot"><button class="sidebar-expand-btn" id="expand-btn" title="Expand">${Icon('right')}</button></div>`}</aside>`;
    document.getElementById('sidebar-root').innerHTML = side();
    document.body.insertAdjacentHTML('beforeend', `<div class="sidebar-backdrop" id="backdrop"></div>` + side('mobile-sidebar'));
    const initial = (s.name || 'U')[0].toUpperCase();
    document.getElementById('topbar-root').outerHTML = `<header class="app-topbar"><div class="topbar-inner"><div class="flex items-center gap-3"><button class="icon-btn mobile-only" id="menu-btn">${Icon('menu', 22)}</button><h1 class="topbar-title">${title}</h1></div>
      <div class="flex items-center gap-2 sm:gap-3">
      <span class="date-chip">${Icon('calendar', 15)}<span>${new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span></span>
      <div class="notif-menu"><button class="icon-btn notif-btn" id="notif-btn" title="Notifications" aria-label="Notifications">${Icon('bell', 20)}<span class="notif-badge" id="notif-badge" hidden>0</span></button>
      <div class="notif-dd" id="notif-dd"><div class="notif-head">Notifications</div><div id="notif-list" class="notif-list"><div class="notif-empty">Loading…</div></div></div></div>
      <div class="profile-menu"><button class="profile-trigger" id="profile-btn"><span class="avatar">${initial}</span><span class="profile-meta"><b>${Fmt.esc(s.name)}</b><span>${s.role === 'ADMIN' ? 'Administrator' : 'Rental Executive'}</span></span></button>
      <div class="profile-dropdown" id="profile-dd"><div class="px-2.5 py-2"><div class="text-sm font-semibold text-gray-800">${Fmt.esc(s.name)}</div><div class="text-xs text-gray-500">${s.role === 'ADMIN' ? 'Administrator' : 'Rental Executive'}</div></div><div class="h-px bg-gray-100 my-1"></div>
      <button class="dd-item" id="reset-data">${Icon('reset', 16)}Reset data</button>
      <button class="dd-item danger" id="logout-btn">${Icon('logout', 16)}Logout</button></div></div></div></div></header>`;
    const html = document.documentElement;
    const setC = c => { html.classList.toggle('sidebar-collapsed', c); html.classList.toggle('sidebar-expanded', !c); try { localStorage.setItem('sidebarCollapsed', c); } catch (e) {} };
    document.getElementById('collapse-btn').onclick = () => setC(true); document.getElementById('expand-btn').onclick = () => setC(false);
    const mo = o => html.classList.toggle('mobile-open', o);
    document.getElementById('menu-btn').onclick = () => mo(true); document.getElementById('backdrop').onclick = () => mo(false);
    const dd = document.getElementById('profile-dd');
    document.getElementById('profile-btn').onclick = e => { e.stopPropagation(); dd.classList.toggle('open'); };
    const nd = document.getElementById('notif-dd');
    document.getElementById('notif-btn').onclick = e => { e.stopPropagation(); dd.classList.remove('open'); nd.classList.toggle('open'); };
    document.addEventListener('click', e => { dd.classList.remove('open'); if (!nd.contains(e.target)) nd.classList.remove('open'); });
    App.notifications();
    document.getElementById('reset-data').onclick = () => Ui.confirm({ title: 'Reset data', message: 'All your changes will be removed and the original sample data will come back.', okText: 'Reset', onOk: () => { Api.resetData(); location.reload(); } });
    document.getElementById('logout-btn').onclick = () => Ui.confirm({ title: 'Logout', message: 'Do you want to log out?', okText: 'Logout', onOk: () => { Api.logout(); location.href = 'login.html'; } });
    return true;
  },
  /* bell: overdue returns, bookings waiting to be dispatched, outstanding money (taken from /api/dashboard) */
  async notifications() {
    const list = document.getElementById('notif-list'), badge = document.getElementById('notif-badge'); if (!list) return;
    try {
      const d = await Api.dashboard(), today = Api.util.today(), items = [];
      (d.overdue || []).forEach(b => items.push({ tone: 'red', icon: 'clock', href: 'operations.html', t: `Return overdue · ${b.id}`, m: `${Fmt.esc(b.customer)} – was due ${b.endDate}` }));
      (d.recent || []).filter(b => b.status === 'CONFIRMED' && b.startDate <= today).forEach(b => items.push({ tone: 'amber', icon: 'truck', href: 'operations.html', t: `Ready to dispatch · ${b.id}`, m: `${Fmt.esc(b.customer)} – starts ${b.startDate}` }));
      if (Number(d.outstanding) > 0) items.push({ tone: 'blue', icon: 'rupee', href: 'payments.html', t: 'Outstanding payments', m: `${Fmt.money(d.outstanding)} still to be collected` });
      badge.textContent = items.length > 9 ? '9+' : items.length; badge.hidden = !items.length;
      list.innerHTML = items.length ? items.map(i => `<a href="${i.href}" class="notif-item"><span class="notif-ic ${i.tone}">${Icon(i.icon, 16)}</span><span class="min-w-0"><b>${i.t}</b><small>${i.m}</small></span></a>`).join('') : '<div class="notif-empty">You are all caught up.</div>';
    } catch (e) { list.innerHTML = '<div class="notif-empty">Could not load notifications.</div>'; }
  },
  /* run an async action, show errors as toast */
  async run(fn, okMsg) { try { const r = await fn(); if (okMsg) Ui.toast(okMsg); return r; } catch (e) { Ui.toast(e.message, 'error'); return undefined; } }
};

/* Any API error that a page does not catch itself (page load, filters, paging) is shown as a toast instead of failing silently. */
window.addEventListener('unhandledrejection', ev => {
  const m = ev.reason && ev.reason.message; if (!m) return;
  ev.preventDefault(); if (typeof Ui !== 'undefined') Ui.toast(m, 'error');
});
