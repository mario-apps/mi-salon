/* =========================================================
   Mi Salón — agenda de citas para salón de belleza
   Todo se guarda en el teléfono (localStorage). Sin servidor.
   ========================================================= */
'use strict';

const STORE_KEY = 'salon-app-v1';

const PALETTES = {
  rosa:     ['#c2185b', '#fce4ec', '#880e4f'],
  morado:   ['#7b1fa2', '#f3e5f5', '#4a148c'],
  turquesa: ['#00897b', '#e0f2f1', '#004d40'],
  dorado:   ['#b8860b', '#fbf3dc', '#7a5a00'],
  negro:    ['#37474f', '#eceff1', '#1c262b'],
  coral:    ['#e64a19', '#fbe9e7', '#a3300e'],
};
const LOGOS = ['✂️', '💅', '💇‍♀️', '💄', '🌸', '✨', '👑', '🪮'];

/* ---------- Utilidades ---------- */
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const toDate = (date, time) => { const [y, m, d] = date.split('-').map(Number); const [h, mi] = (time || '00:00').split(':').map(Number); return new Date(y, m - 1, d, h, mi); };
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const fromMin = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const money = (n) => 'Q' + Number(n || 0).toLocaleString('es-GT', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const fmtLong = (date) => cap(toDate(date).toLocaleDateString('es-GT', { weekday: 'long', day: 'numeric', month: 'long' }));
const fmtShort = (date) => toDate(date).toLocaleDateString('es-GT', { day: 'numeric', month: 'short' });
const fmtTime = (t) => { const [h, m] = t.split(':').map(Number); const ap = h >= 12 ? 'pm' : 'am'; const hh = h % 12 || 12; return `${hh}:${pad(m)} ${ap}`; };
const initials = (name) => (name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
const dur = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : `${m} min`);

/* ---------- Estado ---------- */
let state;
let ui = { tab: 'hoy', agendaDate: ymd(new Date()), clientQ: '', svcType: 'servicio' };

function defaultState() {
  return {
    settings: {
      name: 'Mi Salón', logo: '✂️', color: 'rosa', phoneCode: '502',
      open: '08:00', close: '19:00', slot: 30, remind: 30,
    },
    services: [], clients: [], appts: [],
    meta: { lastDaily: '', seeded: false },
  };
}

function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    state = raw ? JSON.parse(raw) : null;
  } catch (e) { state = null; }
  if (!state) { state = defaultState(); seedDemo(); }
  state.settings = { ...defaultState().settings, ...state.settings };
  state.meta = { ...defaultState().meta, ...state.meta };
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
  catch (e) { toast('No se pudo guardar en el teléfono'); }
}

function seedDemo() {
  const S = (name, type, price, duration, emoji) => ({ id: uid(), name, type, price, duration, emoji });
  state.services = [
    S('Corte de cabello', 'servicio', 60, 30, '✂️'),
    S('Tinte completo', 'servicio', 250, 90, '🎨'),
    S('Mechas / Balayage', 'servicio', 450, 150, '🌟'),
    S('Keratina', 'servicio', 500, 120, '💆‍♀️'),
    S('Peinado de fiesta', 'servicio', 150, 45, '👰'),
    S('Manicure', 'servicio', 80, 40, '💅'),
    S('Pedicure', 'servicio', 100, 50, '🦶'),
    S('Uñas acrílicas', 'servicio', 175, 75, '💎'),
    S('Diseño de cejas', 'servicio', 40, 20, '👁️'),
    S('Maquillaje', 'servicio', 200, 60, '💄'),
    S('Shampoo profesional', 'producto', 95, 0, '🧴'),
    S('Tratamiento capilar', 'producto', 120, 0, '🫙'),
    S('Esmalte de uñas', 'producto', 35, 0, '💅'),
    S('Aceite de argán', 'producto', 85, 0, '✨'),
  ];
  const C = (name, phone) => ({ id: uid(), name, phone, notes: '', created: Date.now() });
  state.clients = [
    C('María José López', '55123456'),
    C('Andrea Pérez', '44221133'),
    C('Lucía Gómez', '30556677'),
    C('Sofía Ramírez', '57889900'),
    C('Daniela Castillo', '42334455'),
    C('Valeria Morales', '31223344'),
  ];
  const svc = (n) => state.services.find((s) => s.name === n);
  const now = new Date();
  // Primera cita de hoy: en ~25 min (redondeado a 5) para que se vea el aviso
  let base = now.getHours() * 60 + now.getMinutes() + 25;
  base = Math.ceil(base / 5) * 5;
  const today = ymd(now);
  const mk = (ci, dayOffset, time, names, status) => ({
    id: uid(), clientId: state.clients[ci].id,
    date: ymd(addDays(now, dayOffset)), time,
    items: names.map((n) => snap(svc(n))), notes: '',
    status: status || 'pendiente', notified: false, created: Date.now(),
  });
  const t = (m) => fromMin(Math.min(Math.max(m, 7 * 60), 22 * 60));
  state.appts = [
    mk(0, 0, t(base), ['Corte de cabello', 'Diseño de cejas']),
    mk(1, 0, t(base + 75), ['Manicure', 'Pedicure']),
    mk(2, 0, t(base + 180), ['Tinte completo', 'Tratamiento capilar']),
    mk(3, 1, '10:00', ['Keratina']),
    mk(4, 1, '15:30', ['Uñas acrílicas']),
    mk(5, 2, '09:00', ['Maquillaje', 'Peinado de fiesta']),
    mk(0, -14, '11:00', ['Tinte completo'], 'atendida'),
    mk(1, -10, '16:00', ['Uñas acrílicas'], 'atendida'),
    mk(2, -21, '10:30', ['Corte de cabello', 'Shampoo profesional'], 'atendida'),
    mk(3, -30, '14:00', ['Mechas / Balayage'], 'atendida'),
  ];
  state.meta.seeded = true;
  save();
}

const snap = (s) => ({ id: s.id, name: s.name, type: s.type, price: Number(s.price) || 0, duration: Number(s.duration) || 0, emoji: s.emoji || '' });
const client = (id) => state.clients.find((c) => c.id === id);
const apptTotal = (a) => a.items.reduce((t, i) => t + (Number(i.price) || 0), 0);
const apptDur = (a) => Math.max(15, a.items.reduce((t, i) => t + (Number(i.duration) || 0), 0));
const apptsOn = (date) => state.appts.filter((a) => a.date === date).sort((a, b) => a.time.localeCompare(b.time));

/* ---------- Tema ---------- */
function applyTheme() {
  const [c, soft, dark] = PALETTES[state.settings.color] || PALETTES.rosa;
  const r = document.documentElement.style;
  r.setProperty('--brand', c); r.setProperty('--brand-soft', soft); r.setProperty('--brand-dark', dark);
  $('meta[name="theme-color"]').setAttribute('content', c);
  $('#salonName').textContent = state.settings.name;
  $('#brandLogo').textContent = state.settings.logo;
  document.title = state.settings.name;
  $('#todayLabel').textContent = cap(new Date().toLocaleDateString('es-GT', { weekday: 'long', day: 'numeric', month: 'long' }));
}

/* ---------- Navegación ---------- */
function go(tab) {
  ui.tab = tab;
  $$('.bottom-nav button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  const fab = $('#fab');
  fab.style.display = tab === 'ajustes' ? 'none' : '';
  fab.setAttribute('aria-label', tab === 'clientes' ? 'Nuevo cliente' : tab === 'servicios' ? 'Nuevo servicio' : 'Nueva cita');
  render();
  window.scrollTo(0, 0);
}
function render() {
  const v = $('#view');
  const views = { hoy: viewHoy, agenda: viewAgenda, clientes: viewClientes, servicios: viewServicios, ajustes: viewAjustes };
  v.innerHTML = views[ui.tab]();
  bindView();
}

/* ---------- Vista: Hoy ---------- */
function statusPill(a) {
  if (a.status === 'atendida') return '<span class="pill ok">Atendida</span>';
  if (a.status === 'cancelada') return '<span class="pill bad">Cancelada</span>';
  const diff = (toDate(a.date, a.time) - new Date()) / 60000;
  if (diff < -apptDur(a)) return '<span class="pill warn">Sin marcar</span>';
  if (diff <= 0) return '<span class="pill warn">En curso</span>';
  if (diff <= state.settings.remind) return '<span class="pill warn">Pronto</span>';
  return '<span class="pill">Pendiente</span>';
}
function apptCard(a, showDate) {
  const c = client(a.clientId) || { name: 'Cliente eliminado' };
  const cls = a.status === 'atendida' ? 'done' : a.status === 'cancelada' ? 'cancel' : '';
  return `<div class="card appt ${cls}" data-appt="${a.id}">
    <div class="time"><b>${fmtTime(a.time).replace(/ (am|pm)/, '')}</b><small>${fmtTime(a.time).slice(-2)}${showDate ? '<br>' + fmtShort(a.date) : ''}</small></div>
    <div class="info">
      <div class="name">${esc(c.name)}</div>
      <div class="svcs">${a.items.map((i) => esc((i.emoji ? i.emoji + ' ' : '') + i.name)).join(' · ') || 'Sin servicios'}</div>
      <div class="meta">${statusPill(a)}<span class="pill">${dur(apptDur(a))}</span><span class="price">${money(apptTotal(a))}</span></div>
    </div></div>`;
}
function countdownText(ms) {
  const m = Math.round(ms / 60000);
  if (m <= 0) return 'Es ahora';
  if (m < 60) return `En ${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  if (h < 24) return `En ${h} h${r ? ' ' + r + ' min' : ''}`;
  const d = Math.round(h / 24);
  return `En ${d} día${d > 1 ? 's' : ''}`;
}
function viewHoy() {
  const today = ymd(new Date());
  const list = apptsOn(today);
  const active = list.filter((a) => a.status !== 'cancelada');
  const done = list.filter((a) => a.status === 'atendida');
  const income = active.reduce((t, a) => t + apptTotal(a), 0);
  const now = new Date();
  const next = state.appts
    .filter((a) => a.status === 'pendiente' && toDate(a.date, a.time) > addDays(now, 0).setMinutes(now.getMinutes() - 10))
    .sort((a, b) => toDate(a.date, a.time) - toDate(b.date, b.time))[0];

  let banner = '';
  if ('Notification' in window && Notification.permission !== 'granted') {
    banner = `<div class="banner"><span>🔔</span><div class="grow">Activa los avisos para que el teléfono te recuerde las citas.</div><button id="enableNotif">Activar</button></div>`;
  }
  const unmarked = state.appts.filter((a) => a.status === 'pendiente' && toDate(a.date, a.time) < new Date(Date.now() - apptDur(a) * 60000));
  if (unmarked.length) {
    banner += `<div class="banner"><span>📝</span><div class="grow">${unmarked.length} cita${unmarked.length > 1 ? 's' : ''} pasada${unmarked.length > 1 ? 's' : ''} sin marcar como atendida.</div><button id="seeUnmarked">Ver</button></div>`;
  }

  let nextHtml = '';
  if (next) {
    const c = client(next.clientId) || { name: '—' };
    nextHtml = `<div class="card next" data-appt="${next.id}">
      <div class="label">Próxima cita</div>
      <div class="who">${esc(c.name)}</div>
      <div class="when">${next.date === today ? 'Hoy' : fmtLong(next.date)} · ${fmtTime(next.time)}</div>
      <div class="muted" style="margin-top:4px">${next.items.map((i) => esc(i.name)).join(', ')}</div>
      <span class="countdown" data-countdown="${toDate(next.date, next.time).getTime()}">${countdownText(toDate(next.date, next.time) - now)}</span>
    </div>`;
  }

  return `${banner}
    <div class="stats">
      <div class="stat"><b>${active.length}</b><span>Citas hoy</span></div>
      <div class="stat"><b>${done.length}</b><span>Atendidas</span></div>
      <div class="stat"><b>${money(income)}</b><span>Estimado</span></div>
    </div>
    ${nextHtml ? '<h2 class="section">Lo que sigue</h2>' + nextHtml : ''}
    <h2 class="section">Agenda de hoy</h2>
    ${list.length ? list.map((a) => apptCard(a)).join('') : `<div class="empty"><span class="big">🌷</span>No hay citas para hoy.<br>Toca <b>＋</b> para agendar una.</div>`}`;
}

/* ---------- Vista: Agenda ---------- */
function viewAgenda() {
  const start = addDays(new Date(), -3);
  const days = Array.from({ length: 31 }, (_, i) => addDays(start, i));
  const strip = days.map((d) => {
    const k = ymd(d);
    const has = state.appts.some((a) => a.date === k && a.status !== 'cancelada');
    return `<button class="day ${k === ui.agendaDate ? 'sel' : ''}" data-day="${k}">
      <small>${d.toLocaleDateString('es-GT', { weekday: 'short' }).replace('.', '')}</small><b>${d.getDate()}</b>${has ? '<i class="dot"></i>' : ''}</button>`;
  }).join('');
  const list = apptsOn(ui.agendaDate);
  const active = list.filter((a) => a.status !== 'cancelada');
  const used = active.reduce((t, a) => t + apptDur(a), 0);
  const avail = toMin(state.settings.close) - toMin(state.settings.open);
  const pct = Math.min(100, Math.round((used / Math.max(avail, 1)) * 100));
  return `<div class="datestrip" id="strip">${strip}</div>
    <div class="card">
      <div class="row"><div class="grow"><b>${fmtLong(ui.agendaDate)}</b>
      <div class="muted">${active.length} cita${active.length === 1 ? '' : 's'} · ${money(active.reduce((t, a) => t + apptTotal(a), 0))} · ocupación ${pct}%</div></div></div>
      <div class="bar"><i style="width:${pct}%"></i></div>
    </div>
    ${list.length ? list.map((a) => apptCard(a)).join('') : `<div class="empty"><span class="big">📅</span>Día libre.<br><button class="btn secondary" id="addOnDay" style="margin-top:12px">Agendar en este día</button></div>`}`;
}

/* ---------- Vista: Clientes ---------- */
function clientStats(c) {
  const hist = state.appts.filter((a) => a.clientId === c.id);
  const visits = hist.filter((a) => a.status === 'atendida');
  const last = visits.sort((a, b) => b.date.localeCompare(a.date))[0];
  const spent = visits.reduce((t, a) => t + apptTotal(a), 0);
  const upcoming = hist.filter((a) => a.status === 'pendiente' && toDate(a.date, a.time) >= new Date()).sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))[0];
  return { hist, visits, last, spent, upcoming };
}
function waLink(phone, text) {
  const digits = String(phone || '').replace(/\D/g, '');
  const full = digits.length <= 8 ? state.settings.phoneCode + digits : digits;
  return `https://wa.me/${full}?text=${encodeURIComponent(text || '')}`;
}
function viewClientes() {
  const q = ui.clientQ.toLowerCase();
  const list = state.clients
    .filter((c) => !q || c.name.toLowerCase().includes(q) || (c.phone || '').includes(q))
    .sort((a, b) => a.name.localeCompare(b.name));
  return `<input class="search" id="clientSearch" placeholder="🔍 Buscar por nombre o teléfono" value="${esc(ui.clientQ)}">
    <div class="muted" style="margin:0 4px 10px">${state.clients.length} cliente${state.clients.length === 1 ? '' : 's'} registrados</div>
    ${list.map((c) => {
      const s = clientStats(c);
      return `<div class="card row" data-client="${c.id}">
        <div class="avatar">${esc(initials(c.name))}</div>
        <div class="grow"><b>${esc(c.name)}</b>
          <div class="muted">${s.visits.length} visita${s.visits.length === 1 ? '' : 's'}${s.last ? ' · última ' + fmtShort(s.last.date) : ''}${s.upcoming ? ' · próxima ' + fmtShort(s.upcoming.date) : ''}</div></div>
        <div class="actions">
          ${c.phone ? `<a class="mini" href="tel:${esc(c.phone)}" data-stop>📞</a><a class="mini" href="${waLink(c.phone, 'Hola ' + c.name.split(' ')[0] + ', te saludamos de ' + state.settings.name + ' 💖')}" target="_blank" data-stop>💬</a>` : ''}
        </div></div>`;
    }).join('') || `<div class="empty"><span class="big">👩</span>${q ? 'Sin resultados.' : 'Aún no hay clientes.'}</div>`}`;
}

/* ---------- Vista: Servicios ---------- */
function viewServicios() {
  const list = state.services.filter((s) => s.type === ui.svcType).sort((a, b) => a.name.localeCompare(b.name));
  return `<div class="tabs">
      <button data-svctype="servicio" class="${ui.svcType === 'servicio' ? 'active' : ''}">💇‍♀️ Servicios</button>
      <button data-svctype="producto" class="${ui.svcType === 'producto' ? 'active' : ''}">🧴 Productos</button>
    </div>
    ${list.map((s) => `<div class="card row" data-svc="${s.id}">
      <div class="avatar" style="font-size:22px">${esc(s.emoji || '•')}</div>
      <div class="grow"><b>${esc(s.name)}</b><div class="muted">${s.type === 'servicio' ? dur(Number(s.duration) || 0) : 'Producto'}</div></div>
      <b>${money(s.price)}</b></div>`).join('') || `<div class="empty"><span class="big">💅</span>No hay ${ui.svcType}s todavía.</div>`}`;
}

/* ---------- Vista: Ajustes ---------- */
function viewAjustes() {
  const s = state.settings;
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  const permTxt = { granted: '✅ Activados', denied: '⛔ Bloqueados (actívalos en ajustes del teléfono)', default: '⚪ Sin activar', unsupported: 'Este navegador no permite avisos' }[perm];
  return `<div class="card">
      <div class="field"><label>Nombre del salón</label><input id="setName" value="${esc(s.name)}" maxlength="40"></div>
      <div class="field"><label>Logo</label><div class="chips">${LOGOS.map((l) => `<button class="chip ${l === s.logo ? 'on' : ''}" data-logo="${l}" style="font-size:20px">${l}</button>`).join('')}</div></div>
      <div class="field"><label>Color</label><div class="colors">${Object.entries(PALETTES).map(([k, v]) => `<button class="color ${k === s.color ? 'on' : ''}" data-color="${k}" style="background:${v[0]}" title="${k}"></button>`).join('')}</div></div>
    </div>
    <h2 class="section">Horario y citas</h2>
    <div class="card">
      <div class="two">
        <div class="field"><label>Abre</label><input type="time" id="setOpen" value="${s.open}"></div>
        <div class="field"><label>Cierra</label><input type="time" id="setClose" value="${s.close}"></div>
      </div>
      <div class="two">
        <div class="field"><label>Horarios cada</label><select id="setSlot">${[15, 30, 60].map((m) => `<option value="${m}" ${m == s.slot ? 'selected' : ''}>${m} min</option>`).join('')}</select></div>
        <div class="field"><label>Avisar antes</label><select id="setRemind">${[10, 15, 30, 60, 120].map((m) => `<option value="${m}" ${m == s.remind ? 'selected' : ''}>${dur(m)}</option>`).join('')}</select></div>
      </div>
      <div class="field"><label>Código de país (WhatsApp)</label><input id="setCode" inputmode="numeric" value="${esc(s.phoneCode)}" maxlength="4"></div>
    </div>
    <h2 class="section">Avisos</h2>
    <div class="card">
      <div class="detail-line"><span>Estado</span><span>${permTxt}</span></div>
      <div class="btn-row"><button class="btn secondary" id="enableNotif">Activar avisos</button><button class="btn secondary" id="testNotif">Probar aviso</button></div>
    </div>
    <h2 class="section">Datos</h2>
    <div class="card">
      <div class="btn-row"><button class="btn secondary" id="exportBtn">⬇️ Respaldar</button><button class="btn secondary" id="importBtn">⬆️ Restaurar</button></div>
      <input type="file" id="importFile" accept="application/json" hidden>
      <button class="btn ghost" id="demoBtn" style="margin-top:10px">Cargar datos de ejemplo</button>
      <button class="btn danger" id="wipeBtn" style="margin-top:6px">Borrar todo</button>
    </div>
    <p class="muted" style="text-align:center;margin:20px 0">${esc(s.name)} · v1.0 · los datos se guardan solo en este teléfono</p>`;
}

/* ---------- Eventos de vista ---------- */
function bindView() {
  $$('[data-appt]').forEach((el) => el.addEventListener('click', () => openApptDetail(el.dataset.appt)));
  $$('[data-client]').forEach((el) => el.addEventListener('click', (e) => { if (e.target.closest('[data-stop]')) return; openClientDetail(el.dataset.client); }));
  $$('[data-svc]').forEach((el) => el.addEventListener('click', () => openServiceForm(el.dataset.svc)));
  $$('[data-day]').forEach((el) => el.addEventListener('click', () => { ui.agendaDate = el.dataset.day; render(); }));
  $$('[data-svctype]').forEach((el) => el.addEventListener('click', () => { ui.svcType = el.dataset.svctype; render(); }));

  const strip = $('#strip');
  if (strip) { const sel = $('.day.sel', strip); if (sel) strip.scrollLeft = sel.offsetLeft - strip.clientWidth / 2 + 28; }
  const addOnDay = $('#addOnDay'); if (addOnDay) addOnDay.onclick = () => openApptForm(null, { date: ui.agendaDate });
  const en = $('#enableNotif'); if (en) en.onclick = enableNotifications;
  const su = $('#seeUnmarked'); if (su) su.onclick = openUnmarked;

  const cs = $('#clientSearch');
  if (cs) cs.addEventListener('input', () => {
    ui.clientQ = cs.value; const pos = cs.selectionStart; render();
    const n = $('#clientSearch'); n.focus(); n.setSelectionRange(pos, pos);
  });

  if (ui.tab === 'ajustes') bindSettings();
}

function bindSettings() {
  const s = state.settings;
  const upd = (fn) => { fn(); save(); applyTheme(); };
  $('#setName').addEventListener('change', (e) => upd(() => { s.name = e.target.value.trim() || 'Mi Salón'; }));
  $$('[data-logo]').forEach((b) => b.onclick = () => { upd(() => { s.logo = b.dataset.logo; }); render(); });
  $$('[data-color]').forEach((b) => b.onclick = () => { upd(() => { s.color = b.dataset.color; }); render(); });
  $('#setOpen').onchange = (e) => upd(() => { s.open = e.target.value || '08:00'; });
  $('#setClose').onchange = (e) => upd(() => { s.close = e.target.value || '19:00'; });
  $('#setSlot').onchange = (e) => upd(() => { s.slot = Number(e.target.value); });
  $('#setRemind').onchange = (e) => upd(() => { s.remind = Number(e.target.value); });
  $('#setCode').onchange = (e) => upd(() => { s.phoneCode = e.target.value.replace(/\D/g, '') || '502'; });
  $('#testNotif').onclick = () => notify('Así se verá un aviso 💖', `${s.name}: tu próxima cita empieza en ${s.remind} min`, 'test');
  $('#exportBtn').onclick = exportData;
  $('#importBtn').onclick = () => $('#importFile').click();
  $('#importFile').onchange = importData;
  $('#demoBtn').onclick = () => confirmSheet('¿Cargar datos de ejemplo?', 'Se reemplazarán los datos actuales por clientes, servicios y citas de muestra.', 'Cargar ejemplo', () => {
    const keep = state.settings; state = defaultState(); state.settings = keep; seedDemo(); toast('Datos de ejemplo cargados'); go('hoy');
  });
  $('#wipeBtn').onclick = () => confirmSheet('¿Borrar todo?', 'Se eliminarán clientes, servicios y citas de este teléfono. No se puede deshacer.', 'Sí, borrar todo', () => {
    const keep = state.settings; state = defaultState(); state.settings = keep; state.meta.seeded = true; save(); toast('Datos borrados'); go('hoy');
  }, true);
}

/* ---------- Hoja inferior (sheet) ---------- */
function openSheet(html, onBind) {
  const sh = $('#sheet');
  sh.innerHTML = '<div class="grab"></div>' + html;
  sh.scrollTop = 0;
  sh.classList.add('open'); $('#backdrop').classList.add('open');
  document.body.style.overflow = 'hidden';
  if (onBind) onBind(sh);
}
function closeSheet() {
  $('#sheet').classList.remove('open'); $('#backdrop').classList.remove('open');
  document.body.style.overflow = '';
}
function confirmSheet(title, text, okLabel, onOk, danger) {
  openSheet(`<h3>${esc(title)}</h3><p class="muted" style="font-size:15px">${esc(text)}</p>
    <div class="btn-row"><button class="btn ghost" id="cNo">Cancelar</button><button class="btn ${danger ? 'danger' : ''}" id="cYes">${esc(okLabel)}</button></div>`, () => {
    $('#cNo').onclick = closeSheet;
    $('#cYes').onclick = () => { closeSheet(); onOk(); };
  });
}

/* ---------- Formulario de cita ---------- */
function busyRanges(date, exceptId) {
  return state.appts
    .filter((a) => a.date === date && a.status !== 'cancelada' && a.id !== exceptId)
    .map((a) => [toMin(a.time), toMin(a.time) + apptDur(a)]);
}
function openApptForm(id, preset = {}) {
  const editing = id ? state.appts.find((a) => a.id === id) : null;
  const f = {
    clientId: editing?.clientId || preset.clientId || '',
    date: editing?.date || preset.date || ymd(new Date()),
    time: editing?.time || '',
    items: editing ? editing.items.map((i) => i.id) : [],
    notes: editing?.notes || '',
  };
  const svcs = state.services.filter((s) => s.type === 'servicio');
  const prods = state.services.filter((s) => s.type === 'producto');
  const chip = (s) => `<button type="button" class="chip ${f.items.includes(s.id) ? 'on' : ''}" data-item="${s.id}">${esc(s.emoji || '')} ${esc(s.name)}<small>${money(s.price)}</small></button>`;
  const clientsSorted = [...state.clients].sort((a, b) => a.name.localeCompare(b.name));

  openSheet(`<h3>${editing ? 'Editar cita' : 'Nueva cita'}</h3>
    <div class="field"><label>Cliente</label>
      <select id="fClient">
        <option value="">— Elegir cliente —</option>
        <option value="__new">➕ Cliente nuevo</option>
        ${clientsSorted.map((c) => `<option value="${c.id}" ${c.id === f.clientId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
      </select></div>
    <div id="newClient" hidden>
      <div class="two">
        <div class="field"><label>Nombre</label><input id="fNewName" placeholder="Nombre y apellido"></div>
        <div class="field"><label>Teléfono</label><input id="fNewPhone" inputmode="tel" placeholder="5555 5555"></div>
      </div>
    </div>
    <div class="field"><label>Servicios</label><div class="chips">${svcs.map(chip).join('') || '<span class="muted">Agrega servicios en la pestaña Servicios</span>'}</div></div>
    ${prods.length ? `<div class="field"><label>Productos (opcional)</label><div class="chips">${prods.map(chip).join('')}</div></div>` : ''}
    <div class="field"><label>Fecha</label><input type="date" id="fDate" value="${f.date}"></div>
    <div class="field"><label>Hora <span id="durHint"></span></label><div class="slots" id="fSlots"></div>
      <input type="time" id="fTime" value="${f.time}" style="margin-top:8px"></div>
    <div class="field"><label>Notas</label><textarea id="fNotes" rows="2" placeholder="Ej.: trae su propio tinte, alergia a…">${esc(f.notes)}</textarea></div>
    <div class="summary"><div><div class="muted">Total estimado</div><b id="fTotal">Q0</b></div><div class="muted" id="fDur" style="text-align:right"></div></div>
    <button class="btn" id="fSave">${editing ? 'Guardar cambios' : 'Agendar cita'}</button>
    <button class="btn ghost" id="fCancel">Cancelar</button>`, (sh) => {

    const refresh = () => {
      const chosen = f.items.map((iid) => state.services.find((s) => s.id === iid)).filter(Boolean);
      const total = chosen.reduce((t, s) => t + Number(s.price || 0), 0);
      const d = Math.max(15, chosen.reduce((t, s) => t + Number(s.duration || 0), 0));
      $('#fTotal', sh).textContent = money(total);
      $('#fDur', sh).innerHTML = chosen.length ? `Duración<br><b style="font-size:15px;color:var(--text)">${dur(d)}</b>` : '';
      $('#durHint', sh).textContent = chosen.length ? `(dura ${dur(d)})` : '';
      // horarios
      const open = toMin(state.settings.open), close = toMin(state.settings.close), step = Number(state.settings.slot) || 30;
      const busy = busyRanges(f.date, editing?.id);
      const isToday = f.date === ymd(new Date());
      const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
      let html = '';
      for (let m = open; m + Math.min(d, step) <= close; m += step) {
        const t = fromMin(m);
        const clash = busy.some(([a, b]) => m < b && m + d > a);
        const past = isToday && m < nowMin;
        if (past) continue;
        html += `<button type="button" class="slot ${clash ? 'busy' : ''} ${t === f.time ? 'on' : ''}" data-slot="${t}">${fmtTime(t)}</button>`;
      }
      $('#fSlots', sh).innerHTML = html || '<span class="muted">No quedan horarios en este día. Puedes escribir una hora abajo.</span>';
      $$('[data-slot]', sh).forEach((b) => b.onclick = () => { f.time = b.dataset.slot; $('#fTime', sh).value = f.time; refresh(); });
    };

    $('#fClient', sh).onchange = (e) => {
      $('#newClient', sh).hidden = e.target.value !== '__new';
      f.clientId = e.target.value;
      if (e.target.value === '__new') $('#fNewName', sh).focus();
    };
    $$('[data-item]', sh).forEach((b) => b.onclick = () => {
      const iid = b.dataset.item;
      f.items = f.items.includes(iid) ? f.items.filter((x) => x !== iid) : [...f.items, iid];
      b.classList.toggle('on'); refresh();
    });
    $('#fDate', sh).onchange = (e) => { f.date = e.target.value; refresh(); };
    $('#fTime', sh).onchange = (e) => { f.time = e.target.value; refresh(); };
    $('#fNotes', sh).oninput = (e) => { f.notes = e.target.value; };
    $('#fCancel', sh).onclick = closeSheet;
    $('#fSave', sh).onclick = () => {
      let clientId = f.clientId;
      if (clientId === '__new') {
        const name = $('#fNewName', sh).value.trim();
        if (!name) return toast('Escribe el nombre del cliente');
        const c = { id: uid(), name, phone: $('#fNewPhone', sh).value.trim(), notes: '', created: Date.now() };
        state.clients.push(c); clientId = c.id;
      }
      if (!clientId) return toast('Elige un cliente');
      if (!f.items.length) return toast('Elige al menos un servicio o producto');
      if (!f.date) return toast('Elige la fecha');
      if (!f.time) return toast('Elige la hora');
      const items = f.items.map((iid) => {
        const s = state.services.find((x) => x.id === iid);
        if (s) return snap(s);
        return editing?.items.find((i) => i.id === iid);
      }).filter(Boolean);
      if (editing) {
        const moved = editing.date !== f.date || editing.time !== f.time;
        Object.assign(editing, { clientId, date: f.date, time: f.time, items, notes: f.notes });
        if (moved) editing.notified = false;
      } else {
        state.appts.push({ id: uid(), clientId, date: f.date, time: f.time, items, notes: f.notes, status: 'pendiente', notified: false, created: Date.now() });
      }
      save(); closeSheet();
      toast(editing ? 'Cita actualizada ✅' : 'Cita agendada ✅');
      ui.agendaDate = f.date;
      render();
      if (!editing) {
        const created = state.appts[state.appts.length - 1];
        setTimeout(() => openApptDetail(created.id, true), 350);
      }
    };
    refresh();
  });
}

/* ---------- Detalle de cita ---------- */
function gcalLink(a) {
  const c = client(a.clientId) || { name: '' };
  const s = toDate(a.date, a.time), e = new Date(s.getTime() + apptDur(a) * 60000);
  const f = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${c.name} – ${a.items.map((i) => i.name).join(', ')}`,
    dates: `${f(s)}/${f(e)}`,
    details: `${state.settings.name}\nTotal: ${money(apptTotal(a))}${a.notes ? '\nNotas: ' + a.notes : ''}`,
  });
  return 'https://calendar.google.com/calendar/render?' + p.toString();
}
function reminderText(a) {
  const c = client(a.clientId) || { name: '' };
  const first = c.name.split(' ')[0];
  const when = a.date === ymd(new Date()) ? 'hoy' : a.date === ymd(addDays(new Date(), 1)) ? 'mañana' : 'el ' + fmtLong(a.date);
  return `Hola ${first} 💖, te recordamos tu cita en *${state.settings.name}* ${when} a las ${fmtTime(a.time)} para: ${a.items.map((i) => i.name).join(', ')}. ¡Te esperamos! Si necesitas cambiar la hora, avísanos por aquí.`;
}
function openApptDetail(id, justCreated) {
  const a = state.appts.find((x) => x.id === id);
  if (!a) return;
  const c = client(a.clientId) || { name: 'Cliente eliminado', phone: '' };
  openSheet(`${justCreated ? '<div class="pill ok" style="display:inline-block;margin-bottom:8px">✅ Cita agendada</div>' : ''}
    <h3>${esc(c.name)}</h3>
    <div class="detail-line"><span>Fecha</span><span>${fmtLong(a.date)}</span></div>
    <div class="detail-line"><span>Hora</span><span>${fmtTime(a.time)} – ${fmtTime(fromMin(toMin(a.time) + apptDur(a)))}</span></div>
    <div class="detail-line"><span>Estado</span><span>${statusPill(a)}</span></div>
    ${a.items.map((i) => `<div class="detail-line"><span>${esc((i.emoji ? i.emoji + ' ' : '') + i.name)}</span><span>${money(i.price)}</span></div>`).join('')}
    <div class="detail-line"><span><b>Total</b></span><span><b>${money(apptTotal(a))}</b></span></div>
    ${a.notes ? `<p class="muted" style="font-size:14px">📝 ${esc(a.notes)}</p>` : ''}
    <div class="link-row">
      ${c.phone ? `<a href="${waLink(c.phone, reminderText(a))}" target="_blank">💬 Recordar por WhatsApp</a><a href="tel:${esc(c.phone)}">📞 Llamar</a>` : ''}
      <a href="${gcalLink(a)}" target="_blank">📆 Agregar a Google Calendar</a>
    </div>
    ${a.status === 'pendiente' ? `<div class="btn-row"><button class="btn" id="dDone">✔ Atendida</button><button class="btn secondary" id="dEdit">✏️ Editar</button></div>
      <button class="btn ghost" id="dCancel">Cancelar cita</button>` : `<button class="btn secondary" id="dReopen">Volver a pendiente</button>`}
    <button class="btn ghost" id="dDel" style="color:var(--bad)">Eliminar</button>`, (sh) => {
    const setStatus = (st, msg) => { a.status = st; save(); closeSheet(); render(); toast(msg); };
    const done = $('#dDone', sh); if (done) done.onclick = () => setStatus('atendida', 'Marcada como atendida ✔');
    const ed = $('#dEdit', sh); if (ed) ed.onclick = () => { closeSheet(); setTimeout(() => openApptForm(a.id), 250); };
    const cn = $('#dCancel', sh); if (cn) cn.onclick = () => setStatus('cancelada', 'Cita cancelada');
    const ro = $('#dReopen', sh); if (ro) ro.onclick = () => setStatus('pendiente', 'Cita pendiente otra vez');
    $('#dDel', sh).onclick = () => confirmSheet('¿Eliminar la cita?', 'Se quitará del historial.', 'Eliminar', () => {
      state.appts = state.appts.filter((x) => x.id !== a.id); save(); render(); toast('Cita eliminada');
    }, true);
  });
}
function openUnmarked() {
  const list = state.appts.filter((a) => a.status === 'pendiente' && toDate(a.date, a.time) < new Date(Date.now() - apptDur(a) * 60000))
    .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
  openSheet(`<h3>Citas sin marcar</h3><p class="muted">Marca si se atendieron para llevar bien el historial y los ingresos.</p>
    ${list.map((a) => `<div class="card row"><div class="grow"><b>${esc(client(a.clientId)?.name || '—')}</b><div class="muted">${fmtShort(a.date)} · ${fmtTime(a.time)} · ${money(apptTotal(a))}</div></div>
      <div class="actions"><button class="mini" data-ok="${a.id}" title="Atendida">✔</button><button class="mini" data-no="${a.id}" title="No vino">✖</button></div></div>`).join('')}
    <button class="btn ghost" id="uClose">Cerrar</button>`, (sh) => {
    const upd = (aid, st) => { const a = state.appts.find((x) => x.id === aid); a.status = st; save(); render(); openUnmarked(); if (!$$('[data-ok]', $('#sheet')).length) closeSheet(); };
    $$('[data-ok]', sh).forEach((b) => b.onclick = () => upd(b.dataset.ok, 'atendida'));
    $$('[data-no]', sh).forEach((b) => b.onclick = () => upd(b.dataset.no, 'cancelada'));
    $('#uClose', sh).onclick = closeSheet;
  });
}

/* ---------- Clientes: detalle y formulario ---------- */
function openClientDetail(id) {
  const c = client(id); if (!c) return;
  const s = clientStats(c);
  const hist = [...s.hist].sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
  const daysSince = s.last ? Math.floor((new Date() - toDate(s.last.date)) / 86400000) : null;
  openSheet(`<div class="row" style="margin-bottom:12px"><div class="avatar" style="width:56px;height:56px;font-size:20px">${esc(initials(c.name))}</div>
      <div class="grow"><h3 style="margin:0">${esc(c.name)}</h3><div class="muted">${esc(c.phone || 'Sin teléfono')}</div></div></div>
    <div class="stats" style="margin-bottom:12px">
      <div class="stat"><b>${s.visits.length}</b><span>Visitas</span></div>
      <div class="stat"><b>${money(s.spent)}</b><span>Gastado</span></div>
      <div class="stat"><b>${daysSince === null ? '—' : daysSince}</b><span>Días sin venir</span></div>
    </div>
    ${c.notes ? `<p class="muted" style="font-size:14px">📝 ${esc(c.notes)}</p>` : ''}
    <div class="link-row">
      ${c.phone ? `<a href="tel:${esc(c.phone)}">📞 Llamar</a><a href="${waLink(c.phone, daysSince !== null && daysSince > 25 ? `Hola ${c.name.split(' ')[0]} 💖, ¡te extrañamos en ${state.settings.name}! ¿Te agendamos una cita esta semana?` : `Hola ${c.name.split(' ')[0]}, te saludamos de ${state.settings.name} 💖`)}" target="_blank">💬 WhatsApp</a>` : ''}
    </div>
    <button class="btn" id="cBook">📅 Agendar cita</button>
    <h2 class="section">Historial</h2>
    ${hist.map((a) => apptCard(a, true)).join('') || '<div class="empty">Sin citas todavía.</div>'}
    <div class="btn-row"><button class="btn secondary" id="cEdit">✏️ Editar</button><button class="btn danger" id="cDel">Eliminar</button></div>`, (sh) => {
    $('#cBook', sh).onclick = () => { closeSheet(); setTimeout(() => openApptForm(null, { clientId: c.id }), 250); };
    $('#cEdit', sh).onclick = () => { closeSheet(); setTimeout(() => openClientForm(c.id), 250); };
    $('#cDel', sh).onclick = () => confirmSheet('¿Eliminar cliente?', `Se eliminará a ${c.name} y sus citas.`, 'Eliminar', () => {
      state.clients = state.clients.filter((x) => x.id !== c.id);
      state.appts = state.appts.filter((a) => a.clientId !== c.id);
      save(); render(); toast('Cliente eliminado');
    }, true);
    $$('[data-appt]', sh).forEach((el) => el.onclick = () => { closeSheet(); setTimeout(() => openApptDetail(el.dataset.appt), 250); });
  });
}
function openClientForm(id) {
  const c = id ? client(id) : null;
  openSheet(`<h3>${c ? 'Editar cliente' : 'Nuevo cliente'}</h3>
    <div class="field"><label>Nombre</label><input id="kName" value="${esc(c?.name || '')}" placeholder="Nombre y apellido"></div>
    <div class="field"><label>Teléfono / WhatsApp</label><input id="kPhone" inputmode="tel" value="${esc(c?.phone || '')}" placeholder="5555 5555"></div>
    <div class="field"><label>Notas</label><textarea id="kNotes" rows="3" placeholder="Tipo de cabello, alergias, preferencias…">${esc(c?.notes || '')}</textarea></div>
    <button class="btn" id="kSave">Guardar</button><button class="btn ghost" id="kCancel">Cancelar</button>`, (sh) => {
    $('#kCancel', sh).onclick = closeSheet;
    $('#kSave', sh).onclick = () => {
      const name = $('#kName', sh).value.trim();
      if (!name) return toast('Escribe el nombre');
      const data = { name, phone: $('#kPhone', sh).value.trim(), notes: $('#kNotes', sh).value.trim() };
      if (c) Object.assign(c, data); else state.clients.push({ id: uid(), created: Date.now(), ...data });
      save(); closeSheet(); render(); toast('Cliente guardado ✅');
    };
    setTimeout(() => $('#kName', sh).focus(), 300);
  });
}

/* ---------- Servicios: formulario ---------- */
function openServiceForm(id) {
  const s = id ? state.services.find((x) => x.id === id) : null;
  const type = s?.type || ui.svcType;
  const emojis = ['✂️', '🎨', '🌟', '💆‍♀️', '👰', '💅', '🦶', '💎', '👁️', '💄', '🧴', '🫙', '✨', '🌸', '🪮', '🧖‍♀️'];
  let emoji = s?.emoji || emojis[0];
  openSheet(`<h3>${s ? 'Editar' : 'Nuevo'} ${type === 'producto' ? 'producto' : 'servicio'}</h3>
    <div class="field"><label>Tipo</label><select id="sType"><option value="servicio" ${type === 'servicio' ? 'selected' : ''}>Servicio</option><option value="producto" ${type === 'producto' ? 'selected' : ''}>Producto</option></select></div>
    <div class="field"><label>Nombre</label><input id="sName" value="${esc(s?.name || '')}" placeholder="Ej.: Corte de dama"></div>
    <div class="two">
      <div class="field"><label>Precio (Q)</label><input id="sPrice" type="number" inputmode="decimal" min="0" value="${s?.price ?? ''}"></div>
      <div class="field" id="durField"><label>Duración (min)</label><input id="sDur" type="number" inputmode="numeric" min="0" step="5" value="${s?.duration ?? 30}"></div>
    </div>
    <div class="field"><label>Ícono</label><div class="chips">${emojis.map((e) => `<button type="button" class="chip ${e === emoji ? 'on' : ''}" data-emoji="${e}" style="font-size:20px">${e}</button>`).join('')}</div></div>
    <button class="btn" id="sSave">Guardar</button>
    ${s ? '<button class="btn ghost" id="sDel" style="color:var(--bad)">Eliminar</button>' : '<button class="btn ghost" id="sCancel">Cancelar</button>'}`, (sh) => {
    const toggleDur = () => { $('#durField', sh).style.visibility = $('#sType', sh).value === 'producto' ? 'hidden' : 'visible'; };
    $('#sType', sh).onchange = toggleDur; toggleDur();
    $$('[data-emoji]', sh).forEach((b) => b.onclick = () => { emoji = b.dataset.emoji; $$('[data-emoji]', sh).forEach((x) => x.classList.toggle('on', x === b)); });
    const cc = $('#sCancel', sh); if (cc) cc.onclick = closeSheet;
    const del = $('#sDel', sh); if (del) del.onclick = () => confirmSheet('¿Eliminar?', `Se quitará "${s.name}" del catálogo. Las citas anteriores lo conservan.`, 'Eliminar', () => {
      state.services = state.services.filter((x) => x.id !== s.id); save(); render(); toast('Eliminado');
    }, true);
    $('#sSave', sh).onclick = () => {
      const name = $('#sName', sh).value.trim();
      const price = Number($('#sPrice', sh).value);
      const t = $('#sType', sh).value;
      if (!name) return toast('Escribe el nombre');
      if (!(price >= 0) || $('#sPrice', sh).value === '') return toast('Escribe el precio');
      const data = { name, price, type: t, duration: t === 'producto' ? 0 : Number($('#sDur', sh).value) || 30, emoji };
      if (s) Object.assign(s, data); else state.services.push({ id: uid(), ...data });
      ui.svcType = t; save(); closeSheet(); render(); toast('Guardado ✅');
    };
  });
}

/* ---------- Avisos ---------- */
let swReg = null;
async function enableNotifications() {
  if (!('Notification' in window)) return toast('Este navegador no permite avisos');
  const p = await Notification.requestPermission();
  if (p === 'granted') { toast('Avisos activados 🔔'); notify('¡Listo! 🔔', 'Te avisaremos antes de cada cita.', 'welcome'); }
  else toast('No se activaron los avisos');
  render();
}
async function notify(title, body, tag) {
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      const opts = { body, tag, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', vibrate: [200, 100, 200], renotify: true };
      if (swReg && swReg.showNotification) { await swReg.showNotification(title, opts); return; }
      new Notification(title, opts); return;
    } catch (e) { /* cae al toast */ }
  }
  toast(`🔔 ${title} — ${body}`, 5000);
}
function checkReminders() {
  const now = new Date();
  const today = ymd(now);
  const remind = Number(state.settings.remind) || 30;
  let changed = false;
  state.appts.forEach((a) => {
    if (a.status !== 'pendiente' || a.notified) return;
    const start = toDate(a.date, a.time);
    const diff = (start - now) / 60000;
    if (diff <= remind && diff > -15) {
      const c = client(a.clientId) || { name: 'Cliente' };
      const when = diff <= 0 ? 'ya empezó' : `en ${Math.round(diff)} min`;
      notify(`Cita ${when}: ${c.name}`, `${fmtTime(a.time)} · ${a.items.map((i) => i.name).join(', ')}`, 'appt-' + a.id);
      a.notified = true; changed = true;
    }
  });
  if (state.meta.lastDaily !== today) {
    const todays = apptsOn(today).filter((a) => a.status === 'pendiente');
    if (todays.length) {
      notify(`Hoy tienes ${todays.length} cita${todays.length > 1 ? 's' : ''} 💖`, todays.slice(0, 4).map((a) => `${fmtTime(a.time)} ${client(a.clientId)?.name || ''}`).join(' · '), 'daily');
    }
    state.meta.lastDaily = today; changed = true;
  }
  if (changed) save();
  // refrescar contadores
  $$('[data-countdown]').forEach((el) => { el.textContent = countdownText(Number(el.dataset.countdown) - Date.now()); });
}
function openBell() {
  const now = new Date();
  const soon = state.appts
    .filter((a) => a.status === 'pendiente' && toDate(a.date, a.time) > new Date(now - 15 * 60000) && toDate(a.date, a.time) < addDays(now, 2))
    .sort((a, b) => toDate(a.date, a.time) - toDate(b.date, b.time));
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  openSheet(`<h3>🔔 Citas por atender</h3>
    ${perm !== 'granted' ? `<div class="banner"><span>🔔</span><div class="grow">Los avisos están apagados.</div><button id="bEnable">Activar</button></div>` : ''}
    <p class="muted">Próximas 48 horas · aviso ${dur(state.settings.remind)} antes de cada cita</p>
    ${soon.map((a) => `<div class="card row" data-appt="${a.id}"><div class="grow"><b>${esc(client(a.clientId)?.name || '—')}</b>
      <div class="muted">${a.date === ymd(now) ? 'Hoy' : 'Mañana'} ${fmtTime(a.time)} · ${a.items.map((i) => esc(i.name)).join(', ')}</div></div>
      <span class="pill warn">${countdownText(toDate(a.date, a.time) - now)}</span></div>`).join('') || '<div class="empty"><span class="big">😌</span>Nada pendiente en las próximas 48 horas.</div>'}
    <button class="btn ghost" id="bClose">Cerrar</button>`, (sh) => {
    const be = $('#bEnable', sh); if (be) be.onclick = async () => { await enableNotifications(); openBell(); };
    $('#bClose', sh).onclick = closeSheet;
    $$('[data-appt]', sh).forEach((el) => el.onclick = () => { closeSheet(); setTimeout(() => openApptDetail(el.dataset.appt), 250); });
  });
}

/* ---------- Respaldo ---------- */
function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `respaldo-${state.settings.name.replace(/\W+/g, '-').toLowerCase()}-${ymd(new Date())}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('Respaldo descargado');
}
function importData(e) {
  const file = e.target.files[0]; if (!file) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const data = JSON.parse(r.result);
      if (!data || !Array.isArray(data.appts) || !Array.isArray(data.clients)) throw new Error('formato');
      state = { ...defaultState(), ...data };
      save(); applyTheme(); toast('Datos restaurados ✅'); go('hoy');
    } catch (err) { toast('Ese archivo no es un respaldo válido'); }
  };
  r.readAsText(file);
}

/* ---------- Toast ---------- */
let toastTimer;
function toast(msg, ms = 2200) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

/* ---------- Inicio ---------- */
function init() {
  load();
  applyTheme();
  $$('.bottom-nav button').forEach((b) => b.addEventListener('click', () => go(b.dataset.tab)));
  $('#fab').addEventListener('click', () => {
    if (ui.tab === 'clientes') openClientForm();
    else if (ui.tab === 'servicios') openServiceForm();
    else openApptForm(null, { date: ui.tab === 'agenda' ? ui.agendaDate : ymd(new Date()) });
  });
  $('#bellBtn').addEventListener('click', openBell);
  $('#backdrop').addEventListener('click', closeSheet);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').then((r) => { swReg = r; }).catch(() => {});
  }
  go('hoy');
  setTimeout(checkReminders, 1500);
  setInterval(checkReminders, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { applyTheme(); render(); checkReminders(); } });
}
document.addEventListener('DOMContentLoaded', init);
