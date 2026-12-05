/* =====================================================================
   api.js  –  LOCAL DATA LAYER (no backend needed)
   Same public interface as the real Spring Boot version (Api.customers.list(), Api.bookings.save() ...),
   but everything runs inside the browser:
     - a ready-made sample database is created on the first visit and kept in localStorage,
     - the business rules are the backend rules (availability by date, late charges, deposits, payment checks),
     - every change is all-or-nothing, like a database transaction.
   To connect the real backend later, replace this file with the HTTP version of api.js.
   Logins:  admin / admin123   ·   executive / exec123
   ===================================================================== */
const Api = (() => {
  const SESSION = 'er_session', TOKEN = 'er_token', DB_KEY = 'er_db', VERSION = 4;
  const pad = (n, l = 2) => String(n).padStart(l, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => iso(new Date());
  const addDays = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return iso(d); };
  const diff = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);
  const days = (s, e) => diff(s, e) + 1;                    // inclusive: 1st–3rd = 3 days
  const num = v => (v === '' || v === null || v === undefined) ? 0 : Number(v);
  const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
  const blank = v => v === undefined || v === null || String(v).trim() === '';
  const clean = v => blank(v) ? null : String(v).trim();
  const fail = m => { throw new Error(m); };
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /* ---------- session ---------- */
  const session = () => { try { return JSON.parse(localStorage.getItem(SESSION)); } catch (e) { return null; } };
  const isAdmin = () => (session() || {}).role === 'ADMIN';
  const clear = () => { try { localStorage.removeItem(SESSION); localStorage.removeItem(TOKEN); } catch (e) { /* ignore */ } };
  const signIn = u => { try { localStorage.setItem(TOKEN, 'local-token'); localStorage.setItem(SESSION, JSON.stringify({ username: u.username, name: u.fullName, role: u.role })); } catch (e) { /* ignore */ } };

  /* ---------- the "database" ---------- */
  let mem = null;
  const persist = () => { try { localStorage.setItem(DB_KEY, JSON.stringify(mem)); } catch (e) { /* private mode: keeps working in memory */ } };
  function load() {
    if (mem) return mem;
    try { const raw = localStorage.getItem(DB_KEY); if (raw) { const x = JSON.parse(raw); if (x && x.v === VERSION) mem = x; } } catch (e) { /* ignore */ }
    if (!mem) { mem = seed(); persist(); }
    return mem;
  }
  /* all-or-nothing write: work on a copy, keep it only if nothing threw */
  function tx(fn) { const work = JSON.parse(JSON.stringify(load())); const out = fn(work); mem = work; persist(); return out; }
  const rd = fn => fn(load());
  const wait = () => new Promise(r => setTimeout(r, 90 + Math.random() * 90));
  function guard() { if (!session()) { clear(); if (!/login/.test(location.pathname)) location.replace('login.html'); fail('Session expired. Please sign in again.'); } }
  const adminOnly = () => { if (!isAdmin()) fail('Only an Admin can do this'); };
  /* every API call: small delay (feels like a server), session check, then the work */
  const run = (fn, { admin = false, open = false } = {}) => (async () => { await wait(); if (!open) guard(); if (admin) adminOnly(); return fn(); })();

  /* ---------- calculations (same rules as the backend) ---------- */
  const sumP = (pays, t) => r2(pays.filter(p => p.type === t).reduce((s, p) => s + p.amount, 0));
  const heldQty = b => b.items.reduce((s, i) => s + i.dispatchedQty - i.returnedQty, 0);
  function calc(b, pays, t) {
    const d = days(b.startDate, b.endDate);
    const subtotal = r2(b.items.reduce((s, i) => s + i.rate * i.qty * d, 0));
    const discount = r2(subtotal * b.discountPct / 100);
    const rental = r2(subtotal - discount);
    const cancelled = b.status === 'CANCELLED';
    const total = cancelled ? 0 : r2(rental + b.lateCharges + b.damageCharges);
    const paid = sumP(pays, 'RENT'), depRec = sumP(pays, 'DEPOSIT'), depApplied = sumP(pays, 'DEPOSIT_ADJUST'), depRef = sumP(pays, 'DEPOSIT_REFUND');
    const settled = r2(paid + depApplied);
    const outstanding = Math.max(0, r2(total - settled));
    let paymentStatus;
    if (cancelled) paymentStatus = 'NA'; else if (total > 0 && outstanding <= 0) paymentStatus = 'PAID'; else if (settled > 0) paymentStatus = 'PARTIAL'; else paymentStatus = 'UNPAID';
    return { days: d, subtotal, discount, rental, total, paid, depositReceived: depRec, depositApplied: depApplied, depositRefunded: depRef, depositBalance: r2(depRec - depApplied - depRef),
      outstanding, paymentStatus, overdue: b.status === 'DISPATCHED' && b.endDate < t && heldQty(b) > 0 };
  }

  /* ---------- row -> the JSON shape the pages expect ---------- */
  const rentedMap = db => { const m = {}; db.bookings.forEach(b => { if (b.status === 'DISPATCHED') b.items.forEach(i => { m[i.equipmentId] = (m[i.equipmentId] || 0) + i.dispatchedQty - i.returnedQty; }); }); return m; };
  const eqView = (e, rented) => ({ id: e.id, code: e.code, name: e.name, category: e.category, dailyRate: e.dailyRate, quantity: e.quantity, maintenance: e.maintenance,
    description: e.description || '', active: e.active, rented, available: Math.max(0, e.quantity - e.maintenance - rented) });
  const custView = (c, outstanding = 0, bookings = 0) => ({ id: c.id, name: c.name, company: c.company || '', mobile: c.mobile, email: c.email || '', address: c.address || '', registeredOn: c.registeredOn, outstanding, bookings });
  const payView = (db, p) => { const b = db.bookings.find(x => x.id === p.bookingId); return { id: p.id, bookingId: p.bookingId, type: p.type, amount: p.amount, mode: p.mode, date: p.date, reference: p.reference || null, customer: db.customers.find(c => c.id === b.customerId).name }; };
  function bookingView(db, b, t, details) {
    const c = db.customers.find(x => x.id === b.customerId), pays = db.payments.filter(p => p.bookingId === b.id), m = calc(b, pays, t);
    const r = { id: b.id, customerId: b.customerId, customer: c.name, company: c.company || '', startDate: b.startDate, endDate: b.endDate, discountPct: b.discountPct, deposit: b.deposit,
      status: b.status, createdAt: b.createdAt, dispatchDate: b.dispatchDate || null, returnDate: b.returnDate || null, lateCharges: b.lateCharges, damageCharges: b.damageCharges, remarks: b.remarks || '',
      items: b.items.map(i => { const it = { equipmentId: i.equipmentId, qty: i.qty, rate: i.rate, dispatchedQty: i.dispatchedQty, returnedQty: i.returnedQty, damagedQty: i.damagedQty };
        if (details) it.equipment = eqView(db.equipment.find(e => e.id === i.equipmentId), 0); return it; }), ...m };
    if (details) { r.payments = pays.map(p => payView(db, p)); r.returns = db.returns.filter(x => x.bookingId === b.id).map(x => ({ equipmentId: x.equipmentId, equipmentName: db.equipment.find(e => e.id === x.equipmentId).name, returnDate: x.returnDate, returnedQty: x.returnedQty, condition: x.condition, lateDays: x.lateDays, lateCharge: x.lateCharge, damageCharge: x.damageCharge, remarks: x.remarks || null })); }
    return r;
  }
  const page = (all, p, s) => { const size = Math.min(Math.max(Number(s) || 10, 1), 100), totalPages = Math.max(1, Math.ceil(all.length / size)), pg = Math.min(Math.max(Number(p) || 1, 1), totalPages);
    return { items: all.slice((pg - 1) * size, pg * size), total: all.length, page: pg, size, totalPages }; };
  const has = (v, q) => String(v || '').toLowerCase().includes(q);

  /* units free on EVERY day of the range (worst day); an overdue booking keeps blocking until it is returned */
  function availableUnits(db, equipmentId, start, end, excludeBookingId) {
    const e = db.equipment.find(x => x.id === Number(equipmentId)); if (!e) fail('Equipment not found');
    if (!start || !end || end < start) return 0;
    if (diff(start, end) > 3660) fail('Date range is too long');
    const t = today(), occ = [];
    db.bookings.forEach(b => { if (b.id === excludeBookingId || b.startDate > end) return;
      b.items.forEach(i => { if (i.equipmentId !== e.id) return;
        if ((b.status === 'CONFIRMED' && b.endDate >= start) || (b.status === 'DISPATCHED' && (b.endDate >= start || i.dispatchedQty > i.returnedQty))) occ.push({ b, i }); }); });
    let worst = Infinity;
    for (let day = start; day <= end; day = addDays(day, 1)) {
      let used = 0;
      occ.forEach(({ b, i }) => { const out = b.status === 'DISPATCHED', qty = out ? i.dispatchedQty - i.returnedQty : i.qty; if (qty <= 0) return;
        const last = out && b.endDate < t ? '9999-12-31' : b.endDate; if (day >= b.startDate && day <= last) used += qty; });
      worst = Math.min(worst, e.quantity - e.maintenance - used);
    }
    return Math.max(0, worst === Infinity ? 0 : worst);
  }

  /* ---------- sample data (dates are relative to today, so it always looks current) ---------- */
  function seed() {
    const T = today(), d = n => addDays(T, n);
    const db = { v: VERSION, seq: { user: 0, customer: 0, equipment: 0, booking: 0, payment: 0 }, users: [], customers: [], equipment: [], bookings: [], payments: [], returns: [] };
    const user = (username, fullName, password, role) => db.users.push({ id: ++db.seq.user, username, fullName, password, role, active: true });
    user('admin', 'Admin', 'admin123', 'ADMIN'); user('executive', 'Executive', 'exec123', 'EXECUTIVE');

    const cust = (name, company, mobile, email, address, ago) => { const n = ++db.seq.customer; db.customers.push({ id: 'CUS-' + pad(n, 4), n, name, company, mobile, email, address, registeredOn: d(-ago) }); return 'CUS-' + pad(n, 4); };
    const C = [
      cust('Rajesh Patil', 'Patil Constructions', '9822011234', 'rajesh@patilconstructions.in', 'Plot 14, Wakad, Pune 411057', 210),
      cust('Sunita Deshmukh', 'Deshmukh Infra Pvt Ltd', '9890123456', 'sunita@deshmukhinfra.in', 'Hinjewadi Phase 2, Pune 411057', 190),
      cust('Amit Kulkarni', 'Kulkarni Fabricators', '9765432109', 'amit@kulkarnifab.in', 'Gat 221, Bhosari MIDC, Pune 411026', 150),
      cust('Vikram Jadhav', 'Jadhav & Sons Builders', '9921345678', 'vikram@jadhavbuilders.in', 'Kothrud, Pune 411038', 120),
      cust('Priya Nair', 'Nair Events & Staging', '9850098765', 'priya@nairevents.in', 'Baner Road, Pune 411045', 90),
      cust('Mohan Shinde', 'Shinde Electricals', '9604455667', 'mohan@shindeelectricals.in', 'Chinchwad, Pimpri-Chinchwad 411019', 60),
      cust('Farhan Sheikh', 'Sheikh Engineering Works', '9370221188', 'farhan@sheikhengg.in', 'Hadapsar Industrial Estate, Pune 411013', 12),
      cust('Neha Bhosale', '', '9545678901', 'neha.bhosale@example.com', 'Aundh, Pune 411007', 5)
    ];
    const eq = (code, name, category, dailyRate, quantity, maintenance, description, active = true) => { const id = ++db.seq.equipment; db.equipment.push({ id, code, name, category, dailyRate, quantity, maintenance, description, active }); return id; };
    const E = {
      EQ001: eq('EQ001', 'Concrete Mixer 350L', 'Construction', 1200, 6, 1, 'Diesel drum mixer, 350 litre'),
      EQ002: eq('EQ002', 'Diesel Generator 15 kVA', 'Power', 3500, 4, 0, 'Silent canopy generator, 3 phase'),
      EQ003: eq('EQ003', 'Welding Machine 400A', 'Fabrication', 800, 8, 1, 'Inverter arc welder with cables'),
      EQ004: eq('EQ004', 'Scaffolding Set (10 sq m)', 'Construction', 450, 40, 0, 'Frames, cross braces and planks'),
      EQ005: eq('EQ005', 'Rotary Hammer Drill', 'Tools', 600, 12, 1, 'SDS-Plus, 26 mm'),
      EQ006: eq('EQ006', 'Plate Compactor', 'Construction', 1500, 3, 0, 'Petrol, 90 kg'),
      EQ007: eq('EQ007', 'Angle Grinder 7"', 'Tools', 250, 15, 0, '2200 W with guard'),
      EQ008: eq('EQ008', 'Water Pump 3 HP', 'Power', 700, 6, 0, 'Self priming, 3 inch outlet'),
      EQ009: eq('EQ009', 'Scissor Lift 26 ft', 'Lifting', 5500, 2, 0, 'Electric, 300 kg platform'),
      EQ010: eq('EQ010', 'Chain Pulley Block 2 Ton', 'Lifting', 350, 10, 0, 'Manual, 3 m lift'),
      EQ011: eq('EQ011', 'Tile Cutter (old model)', 'Tools', 300, 2, 0, 'Retired from rental', false)
    };
    const eqRow = id => db.equipment.find(x => x.id === id);

    /* a booking in any state; the same rules as the real operations (late charge = late days x frozen rate x qty) */
    const book = ({ c, s, e, items, disc = 0, dep = 0, status = 'CONFIRMED', disp = null, remarks = '' }) => {
      const n = ++db.seq.booking, created = addDays(s, -2) > T ? T : addDays(s, -2);
      const b = { id: `BK-${created.slice(0, 4)}-${pad(n, 4)}`, n, customerId: C[c - 1], startDate: s, endDate: e, discountPct: disc, deposit: dep, status, createdAt: created, dispatchDate: null, returnDate: null, lateCharges: 0, damageCharges: 0, remarks,
        items: items.map(([code, qty]) => ({ equipmentId: E[code], qty, rate: eqRow(E[code]).dailyRate, dispatchedQty: 0, returnedQty: 0, damagedQty: 0 })) };
      if (disp) { b.status = 'DISPATCHED'; b.dispatchDate = disp; b.items.forEach(i => { i.dispatchedQty = i.qty; }); }
      db.bookings.push(b); return b;
    };
    const giveBack = (b, date, lines) => {
      const late = Math.max(0, diff(b.endDate, date));
      lines.forEach(([code, qty, cond = 'GOOD', damage = 0]) => { const it = b.items.find(i => i.equipmentId === E[code]);
        const lateCharge = it.rate * late * qty; it.returnedQty += qty; b.lateCharges += lateCharge; b.damageCharges += damage;
        if (cond === 'DAMAGED') { it.damagedQty += qty; eqRow(E[code]).maintenance += qty; }
        db.returns.push({ bookingId: b.id, equipmentId: E[code], returnDate: date, returnedQty: qty, condition: cond, lateDays: late, lateCharge, damageCharge: damage, remarks: '' }); });
      if (heldQty(b) === 0) { b.status = 'RETURNED'; b.returnDate = date; }
    };
    const pay = (b, type, amount, date, mode, reference = null) => { const n = ++db.seq.payment; db.payments.push({ id: 'PAY-' + pad(n, 4), n, bookingId: b.id, type, amount, mode, date, reference }); };
    const bill = b => calc(b, db.payments.filter(p => p.bookingId === b.id), T);

    /* ---- older, completed rentals (they feed the revenue chart) ---- */
    let b = book({ c: 1, s: d(-165), e: d(-162), items: [['EQ001', 2], ['EQ005', 2]], dep: 5000, disp: d(-165) }); giveBack(b, d(-162), [['EQ001', 2], ['EQ005', 2]]);
    pay(b, 'DEPOSIT', 5000, d(-165), 'Cash'); pay(b, 'RENT', bill(b).total, d(-161), 'UPI', 'UPI-48211093'); pay(b, 'DEPOSIT_REFUND', 5000, d(-160), 'Bank Transfer', 'NEFT-70031');
    b = book({ c: 2, s: d(-140), e: d(-135), items: [['EQ002', 1]], dep: 8000, disp: d(-140) }); giveBack(b, d(-135), [['EQ002', 1]]);
    pay(b, 'DEPOSIT', 8000, d(-140), 'Bank Transfer', 'NEFT-61442'); pay(b, 'RENT', bill(b).total, d(-134), 'Bank Transfer', 'NEFT-61987'); pay(b, 'DEPOSIT_REFUND', 8000, d(-133), 'Bank Transfer', 'NEFT-62015');
    b = book({ c: 4, s: d(-112), e: d(-108), items: [['EQ004', 20]], disc: 5, dep: 6000, disp: d(-112) }); giveBack(b, d(-108), [['EQ004', 20]]);
    pay(b, 'DEPOSIT', 6000, d(-112), 'Cash'); pay(b, 'RENT', bill(b).total, d(-107), 'Cheque', 'CHQ-004512'); pay(b, 'DEPOSIT_REFUND', 6000, d(-106), 'Cash');
    b = book({ c: 6, s: d(-85), e: d(-80), items: [['EQ003', 3], ['EQ007', 4]], dep: 4000, disp: d(-85) }); giveBack(b, d(-80), [['EQ003', 3], ['EQ007', 4]]);
    pay(b, 'DEPOSIT', 4000, d(-85), 'UPI', 'UPI-33100821'); pay(b, 'RENT', bill(b).total, d(-79), 'UPI', 'UPI-33987112'); pay(b, 'DEPOSIT_REFUND', 4000, d(-78), 'UPI', 'UPI-34001177');
    b = book({ c: 1, s: d(-62), e: d(-58), items: [['EQ006', 1], ['EQ001', 1]], dep: 5000, disp: d(-62), remarks: 'Returned 2 days late' }); giveBack(b, d(-56), [['EQ006', 1], ['EQ001', 1]]);
    pay(b, 'DEPOSIT', 5000, d(-62), 'Cash'); pay(b, 'RENT', bill(b).total, d(-55), 'Bank Transfer', 'NEFT-83310'); pay(b, 'DEPOSIT_REFUND', 5000, d(-54), 'Cash');
    b = book({ c: 3, s: d(-45), e: d(-41), items: [['EQ005', 2], ['EQ007', 2]], dep: 3000, disp: d(-45) }); giveBack(b, d(-41), [['EQ005', 1], ['EQ007', 2]]); giveBack(b, d(-41), [['EQ005', 1, 'DAMAGED', 1500]]);
    b.remarks = 'One drill came back with a broken chuck'; pay(b, 'DEPOSIT', 3000, d(-45), 'Cash'); pay(b, 'RENT', bill(b).total - 3000, d(-40), 'UPI', 'UPI-55901233'); pay(b, 'DEPOSIT_ADJUST', 3000, d(-40), 'Cash');
    b = book({ c: 5, s: d(-30), e: d(-27), items: [['EQ008', 2], ['EQ002', 1]], dep: 6000, disp: d(-30) }); giveBack(b, d(-25), [['EQ008', 2], ['EQ002', 1]]);
    pay(b, 'DEPOSIT', 6000, d(-30), 'Cash'); pay(b, 'RENT', 8000, d(-24), 'UPI', 'UPI-77120934');
    b = book({ c: 7, s: d(-20), e: d(-18), items: [['EQ010', 4]], dep: 2000, disp: d(-20) }); giveBack(b, d(-18), [['EQ010', 4]]);
    pay(b, 'DEPOSIT', 2000, d(-20), 'Cash'); pay(b, 'DEPOSIT_ADJUST', 2000, d(-18), 'Cash'); pay(b, 'RENT', bill(b).outstanding, d(-18), 'UPI', 'UPI-88014456');

    /* ---- running rentals: two overdue, one partly returned, two on rent ---- */
    b = book({ c: 3, s: d(-10), e: d(-4), items: [['EQ001', 2], ['EQ008', 1]], dep: 4000, disp: d(-10), remarks: 'Site: Bhosari MIDC' });
    pay(b, 'DEPOSIT', 4000, d(-10), 'Cash'); pay(b, 'RENT', 5000, d(-9), 'UPI', 'UPI-90211377');
    b = book({ c: 5, s: d(-8), e: d(-2), items: [['EQ003', 2], ['EQ007', 3]], dep: 3000, disp: d(-8), remarks: 'Stage fabrication for an event' });
    pay(b, 'DEPOSIT', 3000, d(-8), 'UPI', 'UPI-90330012');
    b = book({ c: 4, s: d(-6), e: d(-1), items: [['EQ004', 10], ['EQ009', 1]], disc: 5, dep: 5000, disp: d(-6), remarks: 'Facade work, Kothrud' }); giveBack(b, d(-2), [['EQ004', 4]]);
    pay(b, 'DEPOSIT', 5000, d(-6), 'Bank Transfer', 'NEFT-91120'); pay(b, 'RENT', 12000, d(-5), 'Bank Transfer', 'NEFT-91177');
    b = book({ c: 2, s: d(-2), e: d(3), items: [['EQ002', 1], ['EQ005', 2]], dep: 6000, disp: d(-2), remarks: 'Hinjewadi site office' });
    pay(b, 'DEPOSIT', 6000, d(-2), 'Bank Transfer', 'NEFT-91660'); pay(b, 'RENT', 4000, d(-2), 'UPI', 'UPI-91662244');
    b = book({ c: 1, s: d(-1), e: d(5), items: [['EQ006', 1], ['EQ001', 1]], dep: 3000, disp: d(-1) });
    pay(b, 'DEPOSIT', 3000, d(-1), 'Cash');

    /* ---- upcoming and cancelled ---- */
    b = book({ c: 6, s: d(1), e: d(4), items: [['EQ009', 1], ['EQ010', 2]], dep: 5000 }); pay(b, 'DEPOSIT', 5000, d(0), 'UPI', 'UPI-92004411');
    book({ c: 7, s: d(3), e: d(8), items: [['EQ001', 2], ['EQ002', 2]], disc: 10, remarks: 'Foundation work, Hadapsar' });
    book({ c: 8, s: d(6), e: d(9), items: [['EQ003', 3], ['EQ004', 15]], dep: 2000 });
    book({ c: 2, s: d(2), e: d(3), items: [['EQ008', 2]], status: 'CANCELLED', remarks: 'Customer postponed the work' });
    return db;
  }

  /* ---------- request bodies are normalised the same way as the real api.js ---------- */
  const MOBILE = /^\d{10}$/, EMAIL = /^\S+@\S+\.\S+$/;

  /* ---------- payment rules ---------- */
  function validatePayment(db, b, p, selfId) {
    const t = today();
    if (b.status === 'CANCELLED') fail('Booking is cancelled');
    if (!(p.amount > 0)) fail('Amount must be greater than 0');
    if (Math.abs(p.amount * 100 - Math.round(p.amount * 100)) > 1e-6) fail('Amount can have at most 2 decimal places');
    if (p.amount > 9999999999) fail('Amount is too large');
    if (!p.date) fail('Payment date is required');
    if (p.date > t) fail('Payment date cannot be in the future');
    if (blank(p.mode)) fail('Select a payment mode');
    const ref = clean(p.reference), others = db.payments.filter(x => x.bookingId === b.id && x.id !== selfId);
    const sameEntry = others.some(x => x.type === p.type && x.amount === p.amount && x.date === p.date && (x.reference || null) === ref);
    const sameRef = ref !== null && db.payments.some(x => x.id !== selfId && x.reference === ref);
    if (sameEntry || sameRef) fail('Duplicate payment – this reference/amount is already recorded');
    const c = calc(b, others, t), f = v => String(r2(v));
    if (p.type === 'RENT') { if (p.amount > c.outstanding) fail(`Amount exceeds outstanding balance (₹${f(c.outstanding)})`); }
    else if (p.type === 'DEPOSIT_ADJUST') { if (p.amount > c.depositBalance) fail(`Only ₹${f(c.depositBalance)} deposit available`); if (p.amount > c.outstanding) fail(`Amount exceeds outstanding balance (₹${f(c.outstanding)})`); }
    else if (p.type === 'DEPOSIT_REFUND') { if (b.status !== 'RETURNED') fail('Deposit can be refunded only after all equipment is returned'); if (p.amount > c.depositBalance) fail(`Only ₹${f(c.depositBalance)} deposit available`); }
    else if (p.type !== 'DEPOSIT') fail('Unknown payment type');
  }

  /* ---------- booking create / edit ---------- */
  function saveBooking(db, existing, r) {
    const t = today();
    if (!r.customerId) fail('Select a customer');
    if (!r.startDate || !r.endDate) fail('Start and end date are required');
    if (r.endDate < r.startDate) fail('End date cannot be before start date');
    if (!existing && r.startDate < t) fail('Start date cannot be in the past');
    if (existing && existing.status !== 'CONFIRMED') fail('Only bookings not yet dispatched can be edited');
    if (!r.items.length) fail('Add at least one equipment item');
    const ids = new Set();
    r.items.forEach(i => { if (ids.has(i.equipmentId)) fail('Same equipment added twice – merge the quantities'); ids.add(i.equipmentId); });
    if (r.discountPct < 0 || r.discountPct > 100) fail('Discount must be 0–100%');
    if (r.deposit < 0) fail('Deposit cannot be negative');
    const customer = db.customers.find(c => c.id === r.customerId); if (!customer) fail('Select a customer');
    r.items.forEach(i => { const e = db.equipment.find(x => x.id === i.equipmentId);
      if (!e) fail('Equipment not found'); if (!e.active) fail(e.name + ' is inactive'); if (i.qty < 1) fail('Quantity must be ≥ 1 for ' + e.name);
      const free = availableUnits(db, e.id, r.startDate, r.endDate, existing ? existing.id : null);
      if (i.qty > free) fail(`${e.name}: only ${free} available for these dates (requested ${i.qty})`); });
    let b = existing;
    if (!b) { const n = ++db.seq.booking; b = { id: `BK-${t.slice(0, 4)}-${pad(n, 4)}`, n, status: 'CONFIRMED', createdAt: t, dispatchDate: null, returnDate: null, lateCharges: 0, damageCharges: 0, items: [] }; db.bookings.push(b); }
    Object.assign(b, { customerId: customer.id, startDate: r.startDate, endDate: r.endDate, discountPct: r.discountPct, deposit: r.deposit, remarks: clean(r.remarks) || '' });
    b.items = r.items.map(i => { const old = b.items.find(x => x.equipmentId === i.equipmentId);   // an existing line keeps its frozen rate
      return { equipmentId: i.equipmentId, qty: i.qty, rate: old ? old.rate : db.equipment.find(e => e.id === i.equipmentId).dailyRate, dispatchedQty: 0, returnedQty: 0, damagedQty: 0 }; });
    return bookingView(db, b, t, true);
  }

  const findBooking = (db, id) => db.bookings.find(b => b.id === id) || fail('Booking not found: ' + id);

  return {
    util: { today, addDays, days, iso },
    session, isAdmin,

    /* ----- auth ----- */
    setupRequired: () => run(() => rd(db => db.users.length === 0), { open: true }),
    setup: ({ fullName, username, password }) => run(() => tx(db => {
      if (db.users.length) fail('Setup is already done. Please sign in.');
      if (blank(fullName) || blank(username)) fail('Fill in all the fields'); if (String(password || '').length < 8) fail('Password must be 8 to 72 characters');
      const u = { id: ++db.seq.user, username: username.trim(), fullName: fullName.trim(), password, role: 'ADMIN', active: true }; db.users.push(u); signIn(u); return true; }), { open: true }),
    login: (username, password) => run(() => {
      const u = rd(db => db.users.find(x => x.username.toLowerCase() === String(username || '').trim().toLowerCase()));
      if (!u || u.password !== password) fail('Invalid username or password');
      if (!u.active) fail('This account is disabled. Contact the Admin.');
      signIn(u); return true; }, { open: true }),
    logout: clear,
    /* throw away every change and rebuild the sample data */
    resetData: () => { mem = seed(); persist(); return true; },

    users: {
      list: () => run(() => rd(db => db.users.slice().sort((a, b) => a.username.localeCompare(b.username)).map(u => ({ id: u.id, username: u.username, name: u.fullName, role: u.role, active: u.active }))), { admin: true }),
      create: u => run(() => tx(db => {
        if (blank(u.fullName) || blank(u.username)) fail('Full name and username are required');
        if (!/^[A-Za-z0-9._-]{3,50}$/.test(u.username.trim())) fail('Username must be 3 to 50 characters: letters, numbers, dot, dash, underscore');
        if (String(u.password || '').length < 8) fail('Password must be 8 to 72 characters');
        if (!['ADMIN', 'EXECUTIVE'].includes(u.role)) fail('Select a role');
        if (db.users.some(x => x.username.toLowerCase() === u.username.trim().toLowerCase())) fail('Username already exists');
        const row = { id: ++db.seq.user, username: u.username.trim(), fullName: u.fullName.trim(), password: u.password, role: u.role, active: true }; db.users.push(row);
        return { id: row.id, username: row.username, name: row.fullName, role: row.role, active: true }; }), { admin: true }),
      setActive: (id, active) => run(() => tx(db => {
        const u = db.users.find(x => x.id === Number(id)) || fail('User not found'); const me = (session() || {}).username || '';
        if (!active && u.active) {
          if (u.username.toLowerCase() === me.toLowerCase()) fail('You cannot disable your own login');
          if (u.role === 'ADMIN' && db.users.filter(x => x.role === 'ADMIN' && x.active).length <= 1) fail('At least one active Admin is required'); }
        u.active = !!active; return { id: u.id, username: u.username, name: u.fullName, role: u.role, active: u.active }; }), { admin: true }),
      resetPassword: (id, password) => run(() => tx(db => {
        if (String(password || '').length < 8) fail('Password must be 8 to 72 characters');
        const u = db.users.find(x => x.id === Number(id)) || fail('User not found'); u.password = password; return { id: u.id, username: u.username, name: u.fullName, role: u.role, active: u.active }; }), { admin: true })
    },

    /* ----- dashboard ----- */
    dashboard: () => run(() => rd(db => {
      const t = today(), rented = rentedMap(db), stock = db.equipment.map(e => eqView(e, rented[e.id] || 0));
      const overdueRows = db.bookings.filter(b => b.status === 'DISPATCHED' && b.endDate < t).sort((a, b) => a.endDate.localeCompare(b.endDate) || a.n - b.n);
      const recentRows = db.bookings.slice().sort((a, b) => b.n - a.n).slice(0, 5);
      const outstanding = r2(db.bookings.filter(b => b.status !== 'CANCELLED').reduce((s, b) => s + calc(b, db.payments.filter(p => p.bookingId === b.id), t).outstanding, 0));
      const count = s => db.bookings.filter(b => b.status === s).length;
      const trend = []; const now = new Date();
      for (let i = 5; i >= 0; i--) { const m = new Date(now.getFullYear(), now.getMonth() - i, 1), key = `${m.getFullYear()}-${pad(m.getMonth() + 1)}`;
        trend.push({ month: MONTHS[m.getMonth()], key, amount: r2(db.payments.filter(p => (p.type === 'RENT' || p.type === 'DEPOSIT_ADJUST') && p.date.slice(0, 7) === key).reduce((s, p) => s + p.amount, 0)) }); }
      return { totalEquipment: stock.reduce((s, e) => s + e.quantity, 0), available: stock.reduce((s, e) => s + e.available, 0), rented: stock.reduce((s, e) => s + e.rented, 0), maintenance: stock.reduce((s, e) => s + e.maintenance, 0),
        activeBookings: count('CONFIRMED') + count('DISPATCHED'), overdueReturns: overdueRows.length, monthlyRevenue: trend[trend.length - 1].amount, outstanding, stock,
        overdue: overdueRows.map(b => bookingView(db, b, t, false)), recent: recentRows.map(b => bookingView(db, b, t, false)),
        bookingStatus: { 'Confirmed': count('CONFIRMED'), 'On rent': count('DISPATCHED') - overdueRows.length, 'Overdue': overdueRows.length, 'Returned': count('RETURNED'), 'Cancelled': count('CANCELLED') }, revenueTrend: trend }; })),

    /* ----- customers ----- */
    customers: {
      list: (o = {}) => run(() => rd(db => {
        const t = today(), q = blank(o.q) ? null : String(o.q).trim().toLowerCase();
        let rows = db.customers.filter(c => !q || has(c.id, q) || has(c.name, q) || has(c.company, q) || String(c.mobile).includes(q) || has(c.email, q));
        if (o.filter === 'active') rows = rows.filter(c => db.bookings.some(b => b.customerId === c.id && (b.status === 'CONFIRMED' || b.status === 'DISPATCHED')));
        if (o.filter === 'new') rows = rows.filter(c => c.registeredOn >= addDays(t, -30));
        rows = rows.sort((a, b) => a.n - b.n).map(c => { const bs = db.bookings.filter(b => b.customerId === c.id);
          return custView(c, r2(bs.reduce((s, b) => s + calc(b, db.payments.filter(p => p.bookingId === b.id), t).outstanding, 0)), bs.length); });
        if (o.filter === 'due') rows = rows.filter(c => c.outstanding > 0);
        return page(rows, o.page, o.size); })),
      all: () => run(() => rd(db => db.customers.slice().sort((a, b) => a.name.localeCompare(b.name)).map(c => custView(c)))),
      get: id => run(() => rd(db => { const c = db.customers.find(x => x.id === id) || fail('Customer not found: ' + id), t = today();
        const bs = db.bookings.filter(b => b.customerId === c.id).sort((a, b) => b.n - a.n), hist = bs.map(b => bookingView(db, b, t, false));
        return { ...custView(c, r2(hist.reduce((s, b) => s + b.outstanding, 0)), bs.length), history: hist }; })),
      save: c => run(() => tx(db => {
        const mobile = String(c.mobile || '').trim();
        if (blank(c.name) || !mobile) fail('Name and mobile are required');
        if (!MOBILE.test(mobile)) fail('Mobile must be 10 digits');
        if (!blank(c.email) && !EMAIL.test(String(c.email).trim())) fail('Invalid email');
        const self = c.id ? (db.customers.find(x => x.id === c.id) || fail('Customer not found: ' + c.id)) : null;
        if (db.customers.some(x => x.mobile === mobile && (!self || x.id !== self.id))) fail('Mobile number already registered');
        const body = { name: c.name.trim(), company: clean(c.company) || '', mobile, email: clean(c.email) || '', address: clean(c.address) || '' };
        if (self) { Object.assign(self, body); return custView(self); }
        const n = ++db.seq.customer, row = { id: 'CUS-' + pad(n, 4), n, ...body, registeredOn: today() }; db.customers.push(row); return custView(row); })),
      remove: id => run(() => tx(db => {
        const c = db.customers.find(x => x.id === id) || fail('Customer not found: ' + id);
        if (db.bookings.some(b => b.customerId === c.id)) fail('Customer has rental history and cannot be deleted');
        db.customers = db.customers.filter(x => x.id !== c.id); return null; }), { admin: true })
    },

    /* ----- equipment ----- */
    equipment: {
      list: (o = {}) => run(() => rd(db => {
        const q = blank(o.q) ? null : String(o.q).trim().toLowerCase(), cat = blank(o.category) ? null : o.category, rented = rentedMap(db);
        let rows = db.equipment.filter(e => (!q || has(e.code, q) || has(e.name, q)) && (!cat || e.category === cat));
        if (o.status === 'active' || o.status === 'low') rows = rows.filter(e => e.active); else if (o.status === 'inactive') rows = rows.filter(e => !e.active);
        rows = rows.sort((a, b) => a.id - b.id).map(e => eqView(e, rented[e.id] || 0));
        if (o.status === 'low') rows = rows.filter(e => e.available === 0);
        return { ...page(rows, o.page, o.size), categories: [...new Set(db.equipment.map(e => e.category))].sort() }; })),
      all: () => run(() => rd(db => { const rented = rentedMap(db); return db.equipment.slice().sort((a, b) => a.id - b.id).map(e => eqView(e, rented[e.id] || 0)); })),
      save: e => run(() => tx(db => {
        const code = String(e.code || '').trim(), name = String(e.name || '').trim(), category = String(e.category || '').trim(), rate = num(e.dailyRate), qty = num(e.quantity), maint = num(e.maintenance);
        if (!code || !name || !category) fail('Code, name and category are required');
        if (!(rate > 0)) fail('Daily rate must be greater than 0');
        if (!Number.isInteger(qty) || qty < 1) fail('Quantity must be a whole number ≥ 1');
        if (!Number.isInteger(maint) || maint < 0) fail('Maintenance cannot be negative');
        const self = e.id ? (db.equipment.find(x => x.id === Number(e.id)) || fail('Equipment not found: ' + e.id)) : null;
        if (db.equipment.some(x => x.code.toLowerCase() === code.toLowerCase() && (!self || x.id !== self.id))) fail('Equipment code already exists');
        const rented = self ? (rentedMap(db)[self.id] || 0) : 0;
        if (self ? maint + rented > qty : maint > qty) fail(self ? 'Maintenance + rented units cannot exceed total quantity' : 'Maintenance cannot exceed quantity');
        const body = { code, name, category, dailyRate: rate, quantity: qty, maintenance: maint, description: clean(e.description) || '', active: e.active !== false };
        if (self) { Object.assign(self, body); return eqView(self, rented); }   // existing bookings keep their own frozen rate
        const row = { id: ++db.seq.equipment, ...body }; db.equipment.push(row); return eqView(row, 0); })),
      remove: id => run(() => tx(db => {
        const e = db.equipment.find(x => x.id === Number(id)) || fail('Equipment not found: ' + id);
        if (db.bookings.some(b => b.items.some(i => i.equipmentId === e.id))) fail('Equipment is used in bookings – mark it Inactive instead');
        db.equipment = db.equipment.filter(x => x.id !== e.id); return null; }), { admin: true }),
      /* units free on every day of the range (worst day) */
      availability: (equipmentId, start, end, excludeBookingId) => run(() => rd(db => availableUnits(db, equipmentId, start, end, blank(excludeBookingId) ? null : excludeBookingId)))
    },

    /* ----- bookings ----- */
    bookings: {
      list: (o = {}) => run(() => rd(db => {
        const t = today(), q = blank(o.q) ? null : String(o.q).trim().toLowerCase(), st = blank(o.status) ? null : String(o.status).trim().toUpperCase();
        if (st && !['OVERDUE', 'CONFIRMED', 'DISPATCHED', 'RETURNED', 'CANCELLED'].includes(st)) fail('Unknown status: ' + o.status);
        const rows = db.bookings.filter(b => { const c = db.customers.find(x => x.id === b.customerId);
          return (!q || has(b.id, q) || has(c.name, q) || has(c.company, q)) && (!o.customerId || b.customerId === o.customerId)
            && (!st || (st === 'OVERDUE' ? b.status === 'DISPATCHED' && b.endDate < t : b.status === st)); })
          .sort((a, b) => b.n - a.n).map(b => bookingView(db, b, t, false));
        return page(rows, o.page, o.size); })),
      get: id => run(() => rd(db => bookingView(db, findBooking(db, id), today(), true))),
      save: b => run(() => tx(db => saveBooking(db, b.id ? findBooking(db, b.id) : null, {
        customerId: b.customerId, startDate: b.startDate, endDate: b.endDate, discountPct: num(b.discountPct), deposit: num(b.deposit), remarks: b.remarks || '',
        items: (b.items || []).map(i => ({ equipmentId: Number(i.equipmentId), qty: num(i.qty) })) }))),
      cancel: id => run(() => tx(db => { const b = findBooking(db, id); if (b.status !== 'CONFIRMED') fail('Only bookings not yet dispatched can be cancelled'); b.status = 'CANCELLED'; return null; }))
    },

    /* ----- dispatch & return ----- */
    ops: {
      dispatch: ({ id, date, remarks }) => run(() => tx(db => {
        const b = findBooking(db, id), t = today();
        if (b.status !== 'CONFIRMED') fail('Booking is not ready for dispatch');
        if (!date) fail('Dispatch date is required'); if (date > t) fail('Dispatch date cannot be in the future');
        const rented = rentedMap(db);
        b.items.forEach(i => { const e = db.equipment.find(x => x.id === i.equipmentId), free = e.quantity - e.maintenance - (rented[e.id] || 0);
          if (i.qty > free) fail(`${e.name}: only ${Math.max(0, free)} physically in stock – earlier rentals not yet returned`); });
        b.items.forEach(i => { i.dispatchedQty = i.qty; }); b.status = 'DISPATCHED'; b.dispatchDate = date;
        if (!blank(remarks)) b.remarks = remarks.trim();
        return bookingView(db, b, t, true); })),
      returnItems: ({ id, date, remarks, lines }) => run(() => tx(db => {
        const b = findBooking(db, id), t = today();
        if (b.status !== 'DISPATCHED') fail('Booking is not out on rent');
        if (!date) fail('Return date is required'); if (date > t) fail('Return date cannot be in the future'); if (date < b.dispatchDate) fail('Return date cannot be before dispatch date');
        const use = [], seen = new Set();
        (lines || []).forEach(l => { const q = num(l.returnedQty); if (q > 0) { const eid = Number(l.equipmentId); if (seen.has(eid)) fail('Same equipment appears twice in the return'); seen.add(eid); use.push({ ...l, equipmentId: eid, returnedQty: q }); } });
        if (!use.length) fail('Enter a returned quantity for at least one item');
        const late = Math.max(0, diff(b.endDate, date)), rem = clean(remarks);
        use.forEach(l => {
          const it = b.items.find(i => i.equipmentId === l.equipmentId) || fail('Equipment is not part of this booking'), e = db.equipment.find(x => x.id === l.equipmentId), out = it.dispatchedQty - it.returnedQty;
          if (!Number.isInteger(l.returnedQty)) fail('Returned quantity must be a whole number');
          if (l.returnedQty > out) fail(`${e.name}: cannot return ${l.returnedQty}, only ${out} still out`);
          const damage = num(l.damageCharge); if (damage < 0) fail('Damage charge cannot be negative');
          const cond = l.condition || 'GOOD'; if (cond === 'GOOD' && damage > 0) fail(`${e.name}: damage charge given but condition is Good`);
          const lateCharge = it.rate * late * l.returnedQty;
          it.returnedQty += l.returnedQty; b.lateCharges = r2(b.lateCharges + lateCharge); b.damageCharges = r2(b.damageCharges + damage);
          if (cond === 'DAMAGED') { it.damagedQty += l.returnedQty; e.maintenance += l.returnedQty; }   // damaged units go to maintenance, good units are back in stock
          db.returns.push({ bookingId: b.id, equipmentId: e.id, returnDate: date, returnedQty: l.returnedQty, condition: cond, lateDays: late, lateCharge, damageCharge: damage, remarks: rem }); });
        if (rem) b.remarks = rem;
        if (heldQty(b) === 0) { b.status = 'RETURNED'; b.returnDate = date; }
        return bookingView(db, b, t, true); })),
      lateDays: (end, ret) => Math.max(0, diff(end, ret))   // preview only; the real calculation runs when saving
    },

    /* ----- payments ----- */
    payments: {
      list: (o = {}) => run(() => rd(db => {
        const t = today(), q = blank(o.q) ? null : String(o.q).trim().toLowerCase(), type = blank(o.type) ? null : String(o.type).trim().toUpperCase();
        if (type && !['RENT', 'DEPOSIT', 'DEPOSIT_ADJUST', 'DEPOSIT_REFUND'].includes(type)) fail('Unknown payment type: ' + o.type);
        const rows = db.payments.filter(p => { const v = payView(db, p); return (!q || has(p.id, q) || has(p.bookingId, q) || has(v.customer, q) || has(p.reference, q)) && (!type || p.type === type); })
          .sort((a, b) => b.n - a.n).map(p => payView(db, p));
        let held = 0, out = 0; db.bookings.forEach(b => { const m = calc(b, db.payments.filter(p => p.bookingId === b.id), t); held += m.depositBalance; out += m.outstanding; });
        return { ...page(rows, o.page, o.size), summary: { collected: sumP(db.payments, 'RENT'), depositHeld: r2(held), outstanding: r2(out) } }; })),
      payable: () => run(() => rd(db => { const t = today(); return db.bookings.filter(b => b.status !== 'CANCELLED').sort((a, b) => b.n - a.n).map(b => bookingView(db, b, t, false)); })),
      get: id => run(() => rd(db => { const p = db.payments.find(x => x.id === id) || fail('Payment not found: ' + id), b = findBooking(db, p.bookingId);
        return { ...payView(db, p), booking: bookingView(db, b, today(), true), customerInfo: custView(db.customers.find(c => c.id === b.customerId)) }; })),
      add: p => run(() => tx(db => {
        const b = db.bookings.find(x => x.id === p.bookingId) || fail('Select a booking');
        const body = { type: p.type, amount: num(p.amount), mode: p.mode, date: p.date, reference: p.reference || '' };
        validatePayment(db, b, body, null);
        const n = ++db.seq.payment, row = { id: 'PAY-' + pad(n, 4), n, bookingId: b.id, type: body.type, amount: body.amount, mode: String(body.mode).trim(), date: body.date, reference: clean(body.reference) };
        db.payments.push(row); return payView(db, row); })),
      update: (id, p) => run(() => tx(db => {
        const row = db.payments.find(x => x.id === id) || fail('Payment not found: ' + id), b = findBooking(db, row.bookingId);
        const body = { type: p.type, amount: num(p.amount), mode: p.mode, date: p.date, reference: p.reference || '' };
        validatePayment(db, b, body, row.id);
        Object.assign(row, { type: body.type, amount: body.amount, mode: String(body.mode).trim(), date: body.date, reference: clean(body.reference) });
        if (calc(b, db.payments.filter(x => x.bookingId === b.id), today()).depositBalance < 0) fail('This change would make the deposit balance negative');
        return payView(db, row); })),
      remove: id => run(() => tx(db => {
        const row = db.payments.find(x => x.id === id) || fail('Payment not found: ' + id), b = findBooking(db, row.bookingId);
        if (calc(b, db.payments.filter(x => x.bookingId === b.id && x.id !== row.id), today()).depositBalance < 0) fail('Cannot delete – this deposit has already been adjusted or refunded');
        db.payments = db.payments.filter(x => x.id !== row.id); return null; }), { admin: true })
    }
  };
})();
