if (App.init({ page: 'users', title: 'Users' })) (() => {
  const g = id => document.getElementById(id), me = Api.session() || {};
  if (!Api.isAdmin()) { document.getElementById('page').innerHTML = '<div class="panel p-6 text-sm text-gray-600">Only an Admin can manage users.</div>'; return; }
  document.getElementById('page').innerHTML = `
  <div class="flex flex-wrap items-start justify-between gap-4 mb-6">
    <div><div class="text-[11px] font-semibold tracking-wide uppercase text-primary">Admin</div><h1 class="text-[22px] font-bold tracking-tight text-gray-900">Users</h1>
      <p class="text-[13px] text-gray-500">Create logins for your team. Admin can do everything; Rental Executive cannot delete records or manage users.</p></div>
    <button class="btn btn-primary" id="add">${Icon('plus', 16, 2.5)}Add User</button></div>
  <div class="panel"><div class="panel-head"><div class="panel-title">All users <span class="count-pill" id="cnt">0</span></div></div>
    <div class="overflow-x-auto"><table class="tbl"><thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Status</th><th class="r">Actions</th></tr></thead><tbody id="rows"></tbody></table></div></div>`;
  let list = [];
  async function load() {
    list = await Api.users.list(); g('cnt').textContent = list.length;
    g('rows').innerHTML = list.map(u => { const self = u.username.toLowerCase() === (me.username || '').toLowerCase();
      return `<tr data-id="${u.id}"><td class="cell-main">${Fmt.esc(u.name)}${self ? ' <span class="cell-sub">(you)</span>' : ''}</td><td>${Fmt.esc(u.username)}</td>
      <td>${u.role === 'ADMIN' ? 'Administrator' : 'Rental Executive'}</td><td>${u.active ? Ui.badge('Active', 'green') : Ui.badge('Disabled', 'gray')}</td>
      <td class="r"><button class="btn btn-outline !py-1.5 !text-xs" data-a="pw">Reset password</button>
      <button class="btn btn-outline !py-1.5 !text-xs ml-1" data-a="tg" ${self ? 'disabled title="You cannot disable your own login"' : ''}>${u.active ? 'Disable' : 'Enable'}</button></td></tr>`; }).join('') || '<tr><td colspan="5" class="empty">No users</td></tr>';
    g('rows').querySelectorAll('tr[data-id]').forEach(tr => tr.querySelectorAll('[data-a]').forEach(b => b.onclick = () => (b.dataset.a === 'pw' ? resetPw : toggle)(+tr.dataset.id)));
  }
  g('add').onclick = () => Ui.modal({ title: 'Add User', width: 'max-w-xl', body: `<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
      ${Ui.field('Full name', '<input class="form-input" id="u_name">', { req: 1 })}
      ${Ui.field('Username', '<input class="form-input" id="u_user" autocomplete="off">', { req: 1, hint: 'Letters, numbers, . - _' })}
      ${Ui.field('Password', '<input class="form-input" id="u_pass" type="password" autocomplete="new-password">', { req: 1, hint: 'At least 8 characters' })}
      ${Ui.field('Role', '<select class="form-input" id="u_role"><option value="EXECUTIVE">Rental Executive</option><option value="ADMIN">Administrator</option></select>', { req: 1, hint: 'Executive: daily work (bookings, returns, payments, customers, equipment). Only Administrator can delete records and manage users.' })}</div>`,
    onSave: async el => { await Api.users.create({ fullName: el.querySelector('#u_name').value, username: el.querySelector('#u_user').value, password: el.querySelector('#u_pass').value, role: el.querySelector('#u_role').value }); Ui.toast('User added'); load(); } });
  const resetPw = id => { const u = list.find(x => x.id === id); Ui.modal({ title: 'Reset password – ' + Fmt.esc(u.username), width: 'max-w-md', saveText: 'Set password',
    body: Ui.field('New password', '<input class="form-input" id="n_pass" type="password" autocomplete="new-password">', { req: 1, hint: 'At least 8 characters' }),
    onSave: async el => { const v = el.querySelector('#n_pass').value; if (v.length < 8) throw new Error('Password must be at least 8 characters'); await Api.users.resetPassword(id, v); Ui.toast('Password updated'); } }); };
  const toggle = id => { const u = list.find(x => x.id === id), to = !u.active;
    Ui.confirm({ title: to ? 'Enable user' : 'Disable user', okText: to ? 'Enable' : 'Disable', message: `${to ? 'Enable' : 'Disable'} login <b>${Fmt.esc(u.username)}</b>?${to ? '' : ' They will be signed out on their next request.'}`,
      onOk: async () => { await Api.users.setActive(id, to); Ui.toast(to ? 'User enabled' : 'User disabled'); load(); } }); };
  load();
})();
