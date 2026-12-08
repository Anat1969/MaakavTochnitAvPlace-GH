import { PROJECT, PARTIES, RINGS, SRC, MILESTONES, EVENTS, GAPS, APIYUN, ALIGN, QUESTIONS, DECISIONS, PEOPLE, INVITED, TO_MEET, DOCS, MAP_SPACES, MAP_POINTS, MAP_PROPOSALS } from './data.js';

/* ---------- ענן: Supabase, בלי התחברות ---------- */
const SB = 'https://ktqmwpbzcnzkhjskqisy.supabase.co';
const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt0cW13cGJ6Y256a2hqc2txaXN5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAxODM4OTgsImV4cCI6MjEwNTc1OTg5OH0.uPKn4hrLk16jhDoajMjPl4OmV5j1b3bMIECVmOdhWGI';
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };
const QKEY = 'maakav-queue-v1', CKEY = 'maakav-cache-v1', NKEY = 'maakav-name-v1';
let entries = JSON.parse(localStorage.getItem(CKEY) || '[]');
let cloudOk = null;

async function pull() {
  try {
    const r = await fetch(`${SB}/rest/v1/maakav_entries?select=*&order=created_at.desc&limit=1000`, { headers: H });
    if (!r.ok) throw new Error(r.status);
    entries = await r.json();
    localStorage.setItem(CKEY, JSON.stringify(entries));
    cloudOk = true;
  } catch { cloudOk = false; }
  syncBadge();
}
async function rpc(fn, body) {
  const r = await fetch(`${SB}/rest/v1/rpc/${fn}`, { method: 'POST', headers: H, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(await r.text());
  return r.json().catch(() => null);
}
async function flush() {
  const q = JSON.parse(localStorage.getItem(QKEY) || '[]');
  const left = [];
  for (const item of q) { try { await rpc('maakav_add', { p: item }); } catch { left.push(item); } }
  localStorage.setItem(QKEY, JSON.stringify(left));
  return left.length;
}
async function save(p) {
  p.author = p.author || localStorage.getItem(NKEY) || '';
  const local = { ...p, id: 'local-' + Date.now(), created_at: new Date().toISOString(), pending: true };
  entries.unshift(local);
  render();
  const q = JSON.parse(localStorage.getItem(QKEY) || '[]'); q.push(p); localStorage.setItem(QKEY, JSON.stringify(q));
  const left = await flush();
  if (left) { cloudOk = false; syncBadge(); toast('לא נשמר בענן עדיין. יישלח שוב בפתיחה הבאה.', true); }
  else { await pull(); toast('נשמר בענן, וכל השותפים רואים.'); }
  render();
}
async function removeEntry(id) {
  if (String(id).startsWith('local-')) return;
  try { await rpc('maakav_remove', { p_id: id }); await pull(); toast('הוסר. אפשר לשחזר מהמסד.'); render(); }
  catch { toast('ההסרה לא הצליחה. נסו שוב.', true); }
}
async function upload(file) {
  const safe = file.name.replace(/[^\w.\-]+/g, '_').slice(-80);
  const path = `uploads/${Date.now()}-${safe}`;
  const r = await fetch(`${SB}/storage/v1/object/maakav-files/${path}`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': file.type || 'application/octet-stream' }, body: file });
  if (!r.ok) throw new Error(await r.text());
  return `${SB}/storage/v1/object/public/maakav-files/${path}`;
}
function syncBadge() {
  const el = document.getElementById('sync');
  const q = JSON.parse(localStorage.getItem(QKEY) || '[]').length;
  el.className = 'sync ' + (cloudOk === false || q ? 'off' : cloudOk ? 'on' : '');
  el.textContent = cloudOk === false ? 'לא מחובר לענן' : q ? `${q} ממתינים` : cloudOk ? 'שמור בענן' : 'מתחבר';
}
function toast(msg, bad) {
  const t = document.getElementById('toast'); t.textContent = msg; t.className = 'toast show' + (bad ? ' bad' : '');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.className = 'toast', 3200);
}

/* ---------- עזרים ---------- */
const TODAY = new Date(new Date().toDateString());
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const D = s => new Date(s + 'T00:00:00');
const fmt = s => { const d = typeof s === 'string' ? D(s.slice(0, 10)) : s; return `${d.getDate()}.${d.getMonth() + 1}.${String(d.getFullYear()).slice(2)}`; };
const nis = n => n.toLocaleString('he-IL') + ' ₪';
const days = s => Math.round((D(s) - TODAY) / 864e5);
const src = k => SRC[k] ? (SRC[k].u ? `<a class="src" href="${SRC[k].u}" target="_blank" rel="noopener">${esc(SRC[k].t)}</a>` : `<span class="src">${esc(SRC[k].t)}</span>`) : '';
const lvl = l => `<span class="lvl lvl-${{ 'עובדה': 'f', 'חישוב': 'c', 'פרשנות': 'i', 'הערכה': 'e' }[l] || 'f'}">${l}</span>`;
const pill = s => `<span class="pill p-${{ 'נמסר': 'ok', 'אושר': 'ok', 'תואם': 'ok', 'חלקי': 'part', 'ממתין': 'wait', 'חסר': 'miss' }[s] || 'wait'}">${s}</span>`;
const latestStatus = ref => entries.find(e => e.kind === 'status' && e.ref === ref);
const itemStatus = it => latestStatus(it.id)?.status || it.status;
const ICON = {
  gate: '<svg viewBox="0 0 24 24"><path d="M4 20V8l8-4 8 4v12M9 20v-6h6v6"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 3v18M3 12h18M6 6l12 12M18 6L6 18"/></svg>',
  box: '<svg viewBox="0 0 24 24"><path d="M3 7l9-4 9 4-9 4-9-4zM3 7v10l9 4 9-4V7M12 11v10"/></svg>',
  people: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.6c2.7.2 4.6 1.9 5.3 5"/></svg>',
  doc: '<svg viewBox="0 0 24 24"><path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/></svg>',
  map: '<svg viewBox="0 0 24 24"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/></svg>',
  home: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></svg>',
};

/* ---------- ניווט ---------- */
const PAGES = [
  { id: 'home', t: 'מבט על', i: 'home' },
  { id: 'gates', t: 'אבני דרך', i: 'gate' },
  { id: 'meeting', t: 'כוכב צפון', i: 'star' },
  { id: 'map', t: 'על המפה', i: 'map' },
  { id: 'outputs', t: 'תוצרים', i: 'box' },
  { id: 'people', t: 'אנשים', i: 'people' },
  { id: 'docs', t: 'מסמכים', i: 'doc' },
];
function meetLabel() { const n = days('2026-12-09'); return n === 1 ? 'מחר: כוכב צפון' : n === 0 ? 'היום: כוכב צפון' : 'כוכב צפון'; }
function route() { const h = location.hash.replace(/^#\/?/, '').split('?')[0]; return h || 'cover'; }
function nav() {
  const r = route();
  document.getElementById('nav').innerHTML = PAGES.map(p => `<a href="#/${p.id}" ${r === p.id ? 'aria-current="page"' : ''}>${ICON[p.i]}<span>${p.id === 'meeting' ? meetLabel() : p.t}</span></a>`).join('');
}

/* ---------- חישובים ---------- */
function gateState(m) {
  const its = m.items.map(itemStatus);
  const approved = latestStatus(m.id + '-gate')?.status === 'אושר';
  if (approved) return 'אושר';
  if (its.every(s => s === 'נמסר' || s === 'אושר')) return 'נמסר';
  if (its.some(s => s === 'נמסר' || s === 'חלקי')) return 'חלקי';
  return 'ממתין';
}
function headline() {
  const next = EVENTS.filter(e => D(e.d) > TODAY).sort((a, b) => D(a.d) - D(b.d))[0];
  const delivered = MILESTONES.filter(m => ['נמסר', 'חלקי', 'אושר'].includes(gateState(m))).length;
  const approved = MILESTONES.filter(m => gateState(m) === 'אושר').reduce((s, m) => s + m.pct, 0);
  const n = next ? days(next.d) : null;
  const when = n === 0 ? 'היום' : n === 1 ? 'מחר' : n != null ? `בעוד ${n} ימים` : '';
  return { next, when, delivered, approved };
}

/* ---------- ציר הזמן ---------- */
function timeline() {
  const t0 = D('2026-07-08'), t1 = D('2027-05-20'), W = 1000, H = 250;
  const x = d => W - 30 - ((D(d) - t0) / (t1 - t0)) * (W - 60); // ימין לשמאל
  const lane = { 'עירייה': 78, 'עצבה': 152 };
  const months = []; for (let d = new Date(t0.getFullYear(), t0.getMonth() + 1, 1); d < t1; d.setMonth(d.getMonth() + 1)) months.push(new Date(d));
  const mn = ['ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני', 'יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳'];
  const iso = d => d.toISOString().slice(0, 10);
  const tx = x(iso(TODAY));
  let s = `<svg class="tl" viewBox="0 0 ${W} ${H}" role="img" aria-label="ציר זמן הפרויקט">`;
  s += `<rect x="${x('2026-07-08')}" y="0" width="0" height="0"/>`;
  s += months.map(m => `<g><line x1="${x(iso(m))}" x2="${x(iso(m))}" y1="40" y2="196" class="grid"/><text x="${x(iso(m)) - 4}" y="214" class="mo">${mn[m.getMonth()]}</text></g>`).join('');
  s += `<text x="${W - 30}" y="${lane['עירייה'] - 24}" class="lane-l" fill="${PARTIES['עירייה'].color}">עירייה</text><text x="${W - 30}" y="${lane['עצבה'] + 34}" class="lane-l" fill="${PARTIES['עצבה'].color}">עצבה</text>`;
  s += `<line x1="30" x2="${W - 30}" y1="${lane['עירייה']}" y2="${lane['עירייה']}" class="lane"/><line x1="30" x2="${W - 30}" y1="${lane['עצבה']}" y2="${lane['עצבה']}" class="lane"/>`;
  MILESTONES.forEach(m => {
    const gx = x(m.due), st = gateState(m);
    s += `<g class="gate-mark"><line x1="${gx}" x2="${gx}" y1="34" y2="196" class="gate-l g-${st === 'אושר' ? 'ok' : st === 'ממתין' ? 'wait' : 'part'}"/><rect x="${gx - 15}" y="14" width="30" height="20" rx="2" class="gate-b"/><text x="${gx}" y="29" class="gate-t">${m.pct}%</text></g>`;
  });
  s += `<line x1="${tx}" x2="${tx}" y1="36" y2="200" class="today"/><text x="${tx}" y="236" class="today-t">היום</text>`;
  EVENTS.forEach((e, i) => {
    const cx = x(e.d), cy = lane[e.p], fut = D(e.d) > TODAY, sh = e.k === 'תוצר' || e.k === 'החלטה';
    const c = PARTIES[e.p].color;
    s += `<g class="ev" tabindex="0" data-ev="${i}"><title>${fmt(e.d)}: ${esc(e.t)}</title>` +
      (sh ? `<rect x="${cx - 7}" y="${cy - 7}" width="14" height="14" fill="${fut ? '#fff' : c}" stroke="${c}" stroke-width="2"/>`
          : `<circle cx="${cx}" cy="${cy}" r="${e.k === 'מייל' ? 4.5 : 6.5}" fill="${fut ? '#fff' : c}" stroke="${c}" stroke-width="2"/>`) + `</g>`;
  });
  s += '</svg>';
  return s;
}
function payBar() {
  return `<div class="pay">${MILESTONES.map(m => {
    const st = gateState(m), amt = PROJECT.total * m.pct / 100;
    return `<a href="#/gates?${m.id}" class="pay-seg s-${st === 'אושר' ? 'ok' : st === 'ממתין' ? 'wait' : 'part'}" style="flex:${m.pct}">
      <b>${m.pct}%</b><span>${m.short}</span><small>${nis(amt)}</small></a>`;
  }).join('')}</div>
  <div class="pay-note"><span class="order" style="width:${(PROJECT.approvedOrder / PROJECT.total) * 100}%"></span>
  <p><b>הזמנת עבודה: ${nis(PROJECT.approvedOrder)}</b> מתוך ${nis(PROJECT.total)} לפני מע"מ ${lvl('עובדה')} ${src('order')}<br>
  אבן דרך 1 (${nis(26800)}) נכנסת בהזמנה. <mark>אבן דרך 2 דורשת הזמנה חדשה.</mark> ${lvl('חישוב')}</p></div>`;
}

/* ---------- דפים ---------- */
function pageCover() {
  const h = headline();
  return `<section class="cover">
    <svg class="cover-art" viewBox="0 0 400 400" aria-hidden="true">
      ${[150, 105, 60].map((r, i) => `<circle cx="200" cy="200" r="${r}" class="ring r${i}" stroke="${['#D9822B', '#B83C6F', '#2B6CA3'][i]}" style="--len:${2 * Math.PI * r}"/>`).join('')}
      <circle cx="200" cy="200" r="6" fill="#0E3A53"/>
      ${MILESTONES.map((m, i) => { const a = (-90 + [0, 72, 216, 324][i]) * Math.PI / 180; const st = gateState(m); return `<g class="cv-gate" style="animation-delay:${1.6 + i * .25}s"><circle cx="${200 + 182 * Math.cos(a)}" cy="${200 + 182 * Math.sin(a)}" r="13" fill="${st === 'ממתין' ? '#fff' : '#0E3A53'}" stroke="#0E3A53" stroke-width="2"/><text x="${200 + 182 * Math.cos(a)}" y="${204 + 182 * Math.sin(a)}" fill="${st === 'ממתין' ? '#0E3A53' : '#fff'}">${m.n}</text></g>`; }).join('')}
      <circle cx="200" cy="200" r="190" class="ripple"/>
    </svg>
    <div class="cover-text">
      <p class="kicker">אשדוד · ${PROJECT.tender} · ${PROJECT.contract}</p>
      <h1>מה הובטח, מה נמסר,<br>ומה עוד בדרך.</h1>
      <p class="haiku">אבן נזרקה למים<br>אדווה אחר אדווה<br>שער אחר שער</p>
      <p class="vision"><b>החזון:</b> אשדוד כעיר של טבעות. התכנית הופכת את המרחב הפיזי לזיכרון רגשי.<br><b>המטרה:</b> שהעירייה ועצבה יראו אותה תמונה, באותו רגע.</p>
      ${h.next ? `<p class="next">${h.when}: <b>${esc(h.next.t)}</b></p>` : ''}
      <div class="cta"><a class="btn primary" href="#/home">פתיחה</a><button class="btn" id="share">שיתוף</button></div>
    </div></section>`;
}
function pageHome() {
  const h = headline();
  const done = EVENTS.filter(e => D(e.d) <= TODAY).length;
  return `<section class="page">
    <header class="ph"><p class="kicker">מבט על · ${fmt(TODAY)}</p>
      <h1>${h.delivered} מ-4 אבני הדרך בתנועה. <mark>${h.when}: ${esc(h.next?.t || '')}</mark></h1>
      <p class="lead">כותרת מחושבת מהנתונים: ${done} אירועים מאחור, ${EVENTS.length - done} לפנינו, ${h.approved}% מהתשלומים אושרו במערכת. ${lvl('חישוב')}</p></header>
    <div class="card wide"><div class="tl-wrap">${timeline()}</div>
      <div class="legend"><span><i class="dot" style="background:${PARTIES['עירייה'].color}"></i>עירייה</span><span><i class="dot" style="background:${PARTIES['עצבה'].color}"></i>עצבה</span><span><i class="sq"></i>תוצר או החלטה</span><span><i class="dot small"></i>מייל</span><span><i class="dot hollow"></i>עתידי</span></div>
      <div class="ev-detail" id="evd">בחרו נקודה על הציר.</div></div>
    ${payBar()}
    <div class="split">
      <div class="col-main"><h2>מה חסר עכשיו</h2><ol class="gaps">${GAPS.map(g => `<li><b>${esc(g.t)}</b><span>${esc(g.x)}</span><em style="color:${PARTIES[g.owner].color}">${g.owner}</em></li>`).join('')}</ol></div>
      <div class="col-side"><h2>יומן אחרון</h2><ol class="mini-log">${EVENTS.filter(e => D(e.d) <= TODAY).slice(-6).reverse().map(e => `<li><time>${fmt(e.d)}</time><span style="border-color:${PARTIES[e.p].color}">${esc(e.t)}</span></li>`).join('')}</ol>
      <a class="more" href="#/docs">כל המקורות</a></div>
    </div></section>`;
}
function pageGates() {
  const open = location.hash.split('?')[1];
  return `<section class="page"><header class="ph"><p class="kicker">אבני דרך · לפי ההסכם</p>
    <h1>ארבעה שערים. כל שער: <mark>מה נדרש, מה נמסר, מי מאשר.</mark></h1>
    <p class="lead">התכולה מנספח ד׳ ומהמכתב של עצבה (26.7). סטטוס שמשנים כאן נשמר בענן ומופיע אצל כולם.</p></header>
    <div class="gates">${MILESTONES.map(m => {
      const st = gateState(m), notes = entries.filter(e => e.milestone === m.id && (e.kind === 'note' || e.kind === 'decision') && !e.ref?.startsWith('map:'));
      return `<article class="gate ${open === m.id ? 'focus' : ''}" id="${m.id}">
        <header><span class="gnum">${m.n}</span><div><h2>${m.name}</h2><p>${esc(m.stateNote)}</p></div>
        <div class="gmeta"><b>${m.pct}%</b><span>${nis(PROJECT.total * m.pct / 100)}</span><span>יעד ${fmt(m.due)}</span>${pill(st)}</div></header>
        <ul class="checks">${m.items.map(it => { const s = itemStatus(it), o = latestStatus(it.id); return `<li>
          <div class="ck-t"><b>${esc(it.text)}</b>${it.why ? `<span>${esc(it.why)}</span>` : ''}<small>${src(it.src)}${o ? ` · עודכן ${fmt(o.created_at)}${o.author ? ' בידי ' + esc(o.author) : ''}` : ''}</small></div>
          <select data-status="${it.id}" data-ms="${m.id}" aria-label="סטטוס">${['נמסר', 'חלקי', 'חסר', 'ממתין', 'אושר'].map(x => `<option ${x === s ? 'selected' : ''}>${x}</option>`).join('')}</select>${pill(s)}</li>`; }).join('')}</ul>
        <div class="gate-foot">
          <button class="btn small" data-approve="${m.id}">${st === 'אושר' ? 'בוטל אישור' : 'סימון: השער אושר'}</button>
          <form class="note-f" data-ms="${m.id}"><select name="party"><option>עירייה</option><option>עצבה</option></select><input name="title" required maxlength="200" placeholder="הערה, החלטה או שאלה לשער הזה"><select name="kind"><option value="note">הערה</option><option value="decision">החלטה</option></select><button class="btn small primary">שמירה</button></form>
          ${notes.length ? `<ol class="notes">${notes.map(n => `<li class="${n.kind}"><em style="color:${PARTIES[n.party]?.color || '#333'}">${esc(n.party || '')}${n.author ? ', ' + esc(n.author) : ''}</em> <b>${n.kind === 'decision' ? 'החלטה: ' : ''}</b>${esc(n.title)} <time>${fmt(n.created_at)}</time>${n.pending ? ' <small>ממתין לענן</small>' : `<button class="x" data-del="${n.id}" aria-label="הסרה">×</button>`}</li>`).join('')}</ol>` : ''}
        </div></article>`;
    }).join('')}</div></section>`;
}
function pageMeeting() {
  const A = APIYUN, m2 = MILESTONES[1];
  const byRing = k => A.insights.filter(i => i.ring === k);
  return `<section class="page"><header class="ph"><p class="kicker">9.12.2026 · 15:00 · זום · אבן דרך 2</p>
    <h1>מחר מוצג כוכב הצפון. <mark>על השולחן: 40%, ${nis(53600)}.</mark></h1>
    <p class="lead">קודם מה עצבה הגישה (מסמך האפיון, 3.12), אחר כך תאום הציפיות מול שלוש הטבעות, ובסוף מה לבדוק ולשאול מחר.</p></header>

    <h2 class="sec"><span>1</span>מה הוגש: מסמך האפיון במבט אחד</h2>
    <div class="strip">${A.sections.map((s, i) => `<span><b>${String(i + 1).padStart(2, '0')}</b>${s}</span>`).join('')}</div>
    <div class="split">
      <div class="col-main card">
        <h3>13 תובנות, לפי הטבעות ${lvl('פרשנות')}</h3>
        <p class="hint">השיוך לטבעת הוא קריאה שלנו של המסמך, לא של עצבה. לחיצה על טבעת מסננת.</p>
        <div class="ring-filter">${Object.entries(RINGS).map(([k, r]) => `<button data-ring="${k}" style="--c:${r.color}">${r.name} <b>${byRing(k).length}</b></button>`).join('')}<button data-ring="">הכול</button></div>
        <ol class="insights">${A.insights.map(i => `<li data-r="${i.ring}" style="--c:${RINGS[i.ring].color}"><span class="in-n">${i.n}</span><div><b>${esc(i.t)}</b><span>${esc(i.m)}</span></div></li>`).join('')}</ol>
      </div>
      <div class="col-side">
        <div class="card"><h3>העיר במספרים</h3><div class="stats">${A.stats.map(s => `<div><b>${s.v}</b><span>${s.l}</span></div>`).join('')}</div>
          <div class="ages">${A.ages.map(a => `<div style="flex:${a.v}"><b>${a.v}%</b><span>${a.l}</span></div>`).join('')}</div><p class="hint">${src('apiyun')}</p></div>
        <div class="card"><h3>מי רואיין</h3><ul class="who">${A.people.map(p => `<li><b>${p.n}</b><span>${p.r}</span><time>${p.d}</time></li>`).join('')}</ul>
          <p class="hint warn">לא מופיעים: ${TO_MEET.join(', ')}.</p></div>
      </div>
    </div>
    <div class="split even">
      <div class="card"><h3>5 קהלי יעד</h3><ul class="chips">${A.audiences.map(a => `<li style="--c:${RINGS[a.ring].color}"><b>${a.t}</b><span>${a.x}</span></li>`).join('')}</ul></div>
      <div class="card"><h3>מיפוי חוויה: 5 קטגוריות</h3><ul class="chips">${A.spaces.map(a => `<li style="--c:${RINGS[a.ring].color}"><b>${a.t}</b><span>${a.x}</span></li>`).join('')}</ul></div>
    </div>
    <div class="card"><h3>5 עקרונות להמשך, לפי המסמך</h3><ol class="principles">${A.principles.map(p => `<li>${p}</li>`).join('')}</ol></div>

    <p><a class="btn primary" href="#/map">ההצעות של עצבה על מפת העיר</a></p>
    <h2 class="sec"><span>2</span>תאום ציפיות: מה רצינו מול מה שהוצע</h2>
    <div class="card"><table class="align"><thead><tr><th>מה ענת וההסכם מצפים</th><th>מה המסמך מציע</th><th>מצב</th></tr></thead><tbody>
      ${ALIGN.map(a => `<tr><td><b>${esc(a.want)}</b></td><td>${esc(a.got)}</td><td>${pill(a.level)}</td></tr>`).join('')}</tbody></table>
      <p class="hint">ההשוואה מול שלוש הטבעות: <a href="${PROJECT.ringsApp}/#/home" target="_blank" rel="noopener">אפליקציית שלוש הטבעות</a>. ${lvl('פרשנות')}</p></div>

    <h2 class="sec"><span>3</span>מחר: מה כוכב הצפון חייב להכיל</h2>
    <div class="card"><p class="hint">מסמנים בזמן הפגישה. הסימון נשמר בענן, ומשנה את מצב השער בדף אבני הדרך.</p>
      <ul class="checks">${m2.items.map(it => { const s = itemStatus(it); return `<li><div class="ck-t"><b>${esc(it.text)}</b>${it.why ? `<span>${esc(it.why)}</span>` : ''}<small>${src(it.src)}</small></div><select data-status="${it.id}" data-ms="m2" aria-label="סטטוס">${['נמסר', 'חלקי', 'חסר', 'ממתין'].map(x => `<option ${x === s ? 'selected' : ''}>${x}</option>`).join('')}</select>${pill(s)}</li>`; }).join('')}</ul></div>
    <div class="split even">
      <div class="card"><h3>שאלות לפגישה</h3><ol class="qs">${QUESTIONS.map(q => `<li>${esc(q)}</li>`).join('')}</ol><button class="btn small" data-copy="qs">העתקת השאלות</button></div>
      <div class="card"><h3>החלטות לקבל</h3><ol class="qs">${DECISIONS.map(q => `<li>${esc(q)}</li>`).join('')}</ol><button class="btn small" data-copy="dec">העתקת ההחלטות</button></div>
    </div></section>`;
}
function pageOutputs() {
  const cloud = entries.filter(e => e.kind === 'deliverable');
  const fixed = DOCS.filter(d => d.g === 'תוצר' || d.g === 'הסכם');
  return `<section class="page"><header class="ph"><p class="kicker">תוצרים · כל מה שעולה לפרויקט</p>
    <h1>כל תוצר נרשם כאן, <mark>עם השער שלו.</mark></h1>
    <p class="lead">מעלים קובץ (PDF, מצגת, תמונה, עד 50MB) או מדביקים קישור. הרישום נשמר בענן מיד, בלי התחברות.</p></header>
    <form class="card up-f" id="upf">
      <div class="row"><label>שם התוצר<input name="title" required maxlength="200" placeholder="למשל: מצגת כוכב צפון"></label>
      <label>אבן דרך<select name="milestone">${MILESTONES.map(m => `<option value="${m.id}">${m.n}. ${m.short}</option>`).join('')}<option value="m0">כללי</option></select></label>
      <label>מי מעלה<select name="party"><option>עצבה</option><option>עירייה</option></select></label></div>
      <div class="row"><label>קובץ<input type="file" name="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.pptx,.docx,.xlsx"></label>
      <label>או קישור<input name="url" type="url" placeholder="https://"></label>
      <label>שורה על התוצר<input name="body" maxlength="400" placeholder="מה הוא מציע, במשפט"></label></div>
      <button class="btn primary">רישום התוצר</button></form>
    <div class="outs">${[...cloud.map(c => ({ cloud: true, id: c.id, t: c.title, d: c.created_at, u: c.url || c.file_path, x: c.body, ms: c.milestone, p: c.party, a: c.author, pending: c.pending })),
      ...fixed.map(f => ({ t: f.t, d: f.d, u: f.u, x: f.x, ms: f.g === 'תוצר' ? 'm1' : 'm0', p: 'עצבה', view: f.view, fixed: true }))].map(o => {
      const m = MILESTONES.find(x => x.id === o.ms);
      return `<article class="out"><div class="out-ms">${m ? `<b>${m.n}</b><span>${m.short}</span>` : '<b>·</b><span>הסכם</span>'}</div>
        <div class="out-b"><h3>${esc(o.t)}</h3>${o.x ? `<p>${esc(o.x)}</p>` : ''}<small style="color:${PARTIES[o.p]?.color}">${esc(o.p || '')}${o.a ? ', ' + esc(o.a) : ''} · ${o.fixed ? o.d : fmt(o.d)}${o.pending ? ' · ממתין לענן' : ''}</small></div>
        <div class="out-a">${o.u ? `<a class="btn small" href="${esc(o.u)}" target="_blank" rel="noopener">פתיחה</a>` : ''}${o.view ? `<a class="btn small primary" href="${o.view}">ההמחשה</a>` : ''}${o.cloud && !o.pending ? `<button class="x" data-del="${o.id}" aria-label="הסרה">×</button>` : ''}</div></article>`;
    }).join('')}</div></section>`;
}
function pagePeople() {
  const grp = g => PEOPLE.filter(p => p.g === g);
  const card = p => `<li><div class="p-h"><b>${esc(p.n)}</b>${p.lvl !== 'עובדה' ? lvl(p.lvl) : ''}</div><span class="p-r">${esc(p.r)}</span><span class="p-role">${esc(p.role)}</span>
    ${p.note ? `<small>${esc(p.note)}</small>` : ''}<div class="p-c">${p.e ? `<a href="mailto:${p.e}">${p.e}</a>` : ''}${p.ph ? `<a href="tel:${p.ph.replace(/-/g, '')}">${p.ph}</a>` : ''}</div></li>`;
  return `<section class="page"><header class="ph"><p class="kicker">ספר אנשי קשר · ${PEOPLE.length} אנשים</p>
    <h1>שני צוותים, <mark>שולחן אחד.</mark></h1><p class="lead">מהמיילים, מההסכם וממסמך האפיון. תפקיד שלא נכתב במפורש מסומן "הערכה".</p></header>
    <div class="split even">
      <div><h2 class="team" style="--c:${PARTIES['עירייה'].color}">עיריית אשדוד</h2><ul class="people">${grp('עירייה').map(card).join('')}</ul>
        <p class="hint">זומנו לתהליך במייל 12.11, תפקיד לא אומת: ${INVITED.join(', ')}.</p></div>
      <div><h2 class="team" style="--c:${PARTIES['עצבה'].color}">שלומית עצבה בע"מ</h2><ul class="people">${grp('עצבה').map(card).join('')}</ul>
        <p class="hint">atzaba.com · אסטרטגיית חוויה, אוצרות, שילוט, מסלולים ותוכן.</p></div>
    </div></section>`;
}
function pageDocs() {
  const gs = [...new Set(DOCS.map(d => d.g))];
  return `<section class="page"><header class="ph"><p class="kicker">מסמכים ומקורות</p>
    <h1>המקרו, ההסכם והתוצרים, <mark>במקום אחד.</mark></h1><p class="lead">המסמכים נשמרים בריפו של הפרויקט. אפליקציית שלוש הטבעות היא מסמך תאום הציפיות החי.</p></header>
    <div class="docs">${gs.map(g => `<section><h2>${g}</h2><ul>${DOCS.filter(d => d.g === g).map(d => `<li>${d.u ? `<a href="${d.u}" target="_blank" rel="noopener"><b>${esc(d.t)}</b></a>` : `<b>${esc(d.t)}</b>`}${d.d ? `<time>${d.d}</time>` : ''}${d.x ? `<span>${esc(d.x)}</span>` : ''}</li>`).join('')}</ul></section>`).join('')}</div>
    <h2 class="sec"><span>·</span>כל האירועים, מהמיילים ומהמסמכים</h2>
    <ol class="log">${EVENTS.map(e => `<li class="${D(e.d) > TODAY ? 'fut' : ''}"><time>${fmt(e.d)}</time><i style="background:${PARTIES[e.p].color}"></i><div><b>${esc(e.t)}</b> <em>${e.k}</em>${e.x ? `<span>${esc(e.x)}</span>` : ''}<small>${src(e.src)}</small></div></li>`).join('')}</ol>
    <p class="hint">קישורי Gmail אינם מוצגים, כי הם נפתחים רק בתיבה של מי שקיבל את המייל.</p></section>`;
}


/* ---------- המפה: ההצעות של עצבה על העיר ---------- */
const NOT_LOCATED = ['תל אשדוד', 'הפארק האקולוגי', 'המרכז לפיוט', 'שוק הים בחוף לידו', 'שוק הלילה (תובנה 07)'];
const hav = (a, b) => { const R = 6371000, r = Math.PI / 180, dl = (b[0] - a[0]) * r, dn = (b[1] - a[1]) * r; return 2 * R * Math.asin(Math.sqrt(Math.sin(dl / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dn / 2) ** 2)); };
const ptById = id => MAP_POINTS.find(p => p.id === id);
let RINGLINES = null, LMAP = null, mapSel = null, mapView = null;
const mapLayers = { rings: true, proposals: true, points: true };
function nearRing(p) {
  if (!RINGLINES) return null;
  let best = null;
  for (const [k, r] of Object.entries(RINGLINES)) { const d = Math.min(...r.line.map(q => hav([p.lat, p.lng], q))); if (!best || d < best.d) best = { k, d }; }
  return best;
}
function mapStats() {
  const pts = MAP_POINTS.filter(p => p.s !== 'gap');
  const on = RINGLINES ? pts.filter(p => nearRing(p).d <= 250).length : null;
  const f = MAP_PROPOSALS[0], straight = f.via.slice(1).reduce((s, id, i) => s + hav([ptById(f.via[i]).lat, ptById(f.via[i]).lng], [ptById(id).lat, ptById(id).lng]), 0);
  return { pts: pts.length, on, straight, heart: RINGLINES?.heart.meters };
}
function pageMap() {
  const st = mapStats();
  const km = m => (m / 1000).toLocaleString('he-IL', { maximumFractionDigits: 1 });
  const notes = entries.filter(e => e.ref?.startsWith('map:') && e.kind !== 'status');
  return `<section class="page map-page"><header class="ph"><p class="kicker">על המפה · מסמך האפיון (3.12) מול שלוש הטבעות</p>
    <h1>טבעת המייסדים היא ${km(st.straight)} ק"מ בקו ישר. <mark>ברחובות, טבעת הלב היא ${st.heart ? km(st.heart) : '5.3'} ק"מ.</mark></h1>
    <p class="lead">עצבה כותבות "כ-3 ק"מ" בין ארבעת מרכזי הרובעים ${lvl('עובדה')} ${src('apiyun')}. המרחק בין המרכזים בקו אווירי ${lvl('חישוב')}. התוואי ברחובות לקוח מאפליקציית שלוש הטבעות ${lvl('חישוב')}. <b>שאלה למחר:</b> איזה מסלול הליכה עומד מאחורי ה-3 ק"מ?</p></header>
    <div class="map-grid">
      <div class="map-wrap"><div id="lmap" class="lmap" role="region" aria-label="מפת אשדוד עם ההצעות של עצבה"></div>
        <div class="map-tog">${[['points', 'מה עצבה מיפו'], ['proposals', 'ההצעות של עצבה'], ['rings', 'שלוש הטבעות']].map(([k, t]) => `<label><input type="checkbox" data-layer="${k}" ${mapLayers[k] ? 'checked' : ''}>${t}</label>`).join('')}</div></div>
      <aside class="map-side">
        <div class="card"><h3>במבט אחד</h3><div class="stats three">
          <div><b>${st.pts}</b><span>מקומות שעצבה מיפו, על המפה</span></div>
          <div><b>${st.on ?? '...'}</b><span>מהם עד 250 מ' מטבעת</span></div>
          <div><b>0</b><span>מקומות בנמל</span></div></div>
          <p class="hint">"עד 250 מ' מטבעת" ${lvl('חישוב')}: המרחק הקצר ביותר לתוואי הטבעות. מיקום שסומן "משוער" לקוח מאפליקציית הטבעות ולא נבדק בשטח.</p></div>
        <div class="card" id="map-detail">${mapDetail(mapSel)}</div>
        <div class="card"><h3>מקרא</h3><ul class="m-legend">${Object.entries(MAP_SPACES).map(([k, v]) => `<li><i style="background:${RINGS[v.ring].color}" class="${k === 'gap' ? 'gap' : ''}"></i>${v.t}</li>`).join('')}
          <li><i class="line" style="border-color:${RINGS.heart.color}"></i>קו מלא: טבעת ברחובות</li><li><i class="line dash" style="border-color:#0E3A53"></i>קו מקווקו: הצעה של עצבה, סכמטי</li><li class="hint">בטבעת התנועה, הקטעים הישרים דרך החולות והנחל הם חיבור תכנוני, לא דרך ממופה.</li></ul>
          <p class="hint">לא ממוקמים, כי אין להם מיקום במקורות שלנו: ${NOT_LOCATED.join(', ')}.</p></div>
        ${notes.length ? `<div class="card"><h3>הערות על המפה</h3><ol class="notes">${notes.map(n => `<li><em style="color:${PARTIES[n.party]?.color || '#333'}">${esc(n.party || '')}${n.author ? ', ' + esc(n.author) : ''}</em> <b>${esc(ptById(n.ref.slice(4))?.n || '')}:</b> ${esc(n.title)} <time>${fmt(n.created_at)}</time></li>`).join('')}</ol></div>` : ''}
      </aside></div></section>`;
}
function mapDetail(id) {
  const p = id && ptById(id), pr = id && MAP_PROPOSALS.find(x => x.id === id);
  if (pr) return `<p class="kicker" style="color:${RINGS[pr.ring].color}">הצעה של עצבה · תובנה ${pr.ins}</p><h3>${pr.t}</h3><p>${esc(pr.x)}</p>${pr.claim ? `<p><b>במסמך:</b> ${pr.claim}</p>` : ''}`;
  if (!p) return `<h3>בחרו מקום על המפה</h3><p class="hint">לכל מקום: איזו קטגוריה, אילו תובנות נוגעות בו, והטבעת הקרובה. אפשר להוסיף הערה, והיא נשמרת בענן לכולם.</p>`;
  const sp = MAP_SPACES[p.s], nr = nearRing(p), notes = entries.filter(e => e.ref === 'map:' + p.id);
  const ins = p.ins.map(n => APIYUN.insights.find(i => i.n === n)).filter(Boolean);
  return `<p class="kicker" style="color:${RINGS[sp.ring].color}">${sp.t} · מיקום ${p.pos}</p><h3>${esc(p.n)}</h3><p>${esc(p.x)}</p>
    ${ins.length ? `<ul class="m-ins">${ins.map(i => `<li style="--c:${RINGS[i.ring].color}"><b>${i.n}</b> ${esc(i.t)}</li>`).join('')}</ul>` : ''}
    ${nr ? `<p class="hint">הטבעת הקרובה: <b style="color:${RINGS[nr.k].color}">${RINGS[nr.k].name}</b>, ${Math.round(nr.d).toLocaleString('he-IL')} מ' ${lvl('חישוב')}</p>` : ''}
    ${notes.length ? `<ol class="notes">${notes.map(n => `<li><em>${esc(n.party || '')}${n.author ? ', ' + esc(n.author) : ''}</em> ${esc(n.title)} <time>${fmt(n.created_at)}</time></li>`).join('')}</ol>` : ''}
    <form class="note-f map-f" data-ref="map:${p.id}"><select name="party"><option>עירייה</option><option>עצבה</option></select><input name="title" required maxlength="200" placeholder="הערה על המקום"><button class="btn small primary">שמירה</button></form>`;
}
function loadLeaflet() {
  if (window.L) return Promise.resolve();
  return new Promise((ok, bad) => {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(css);
    const js = document.createElement('script'); js.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'; js.onload = ok; js.onerror = bad; document.head.appendChild(js);
  });
}
async function drawMap() {
  const el = document.getElementById('lmap'); if (!el) return;
  try { await loadLeaflet(); } catch { el.innerHTML = '<p class="hint" style="padding:20px">המפה לא נטענה. בדקו חיבור לרשת.</p>'; return; }
  if (!RINGLINES) { try { RINGLINES = await (await fetch('rings.json')).json(); render(); return; } catch { RINGLINES = null; } }
  const L = window.L;
  LMAP = L.map(el, { zoomControl: true, attributionControl: true }).setView(mapView ? mapView[0] : [31.803, 34.648], mapView ? mapView[1] : 13);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(LMAP);
  const groups = { rings: L.layerGroup(), proposals: L.layerGroup(), points: L.layerGroup() };
  if (RINGLINES) Object.entries(RINGLINES).forEach(([k, r]) => L.polyline(r.line, { color: RINGS[k].color, weight: 5, opacity: .75 }).bindTooltip(`טבעת ${RINGS[k].name} · ${(r.meters / 1000).toFixed(1)} ק"מ ברחובות`, { sticky: true }).addTo(groups.rings));
  MAP_PROPOSALS.forEach(pr => {
    const ll = pr.via.map(id => [ptById(id).lat, ptById(id).lng]);
    L.polyline(ll, { color: '#0E3A53', weight: 3, dashArray: '8 7', opacity: .9 }).bindTooltip(`הצעה של עצבה: ${pr.t}`, { sticky: true }).on('click', () => pickMap(pr.id)).addTo(groups.proposals);
  });
  MAP_POINTS.forEach(p => {
    const c = RINGS[MAP_SPACES[p.s].ring].color, gap = p.s === 'gap';
    L.circleMarker([p.lat, p.lng], { radius: gap ? 11 : 8, color: gap ? '#C0392B' : '#fff', weight: gap ? 3 : 2, dashArray: gap ? '4 3' : null, fillColor: gap ? '#fff' : c, fillOpacity: 1 })
      .bindTooltip(p.n, { direction: 'top' }).on('click', () => pickMap(p.id)).addTo(groups.points);
  });
  Object.entries(groups).forEach(([k, g]) => { if (mapLayers[k]) g.addTo(LMAP); });
  LMAP._groups = groups;
}
function pickMap(id) { mapSel = id; const d = document.getElementById('map-detail'); if (d) d.innerHTML = mapDetail(id); }

/* ---------- רינדור ואירועים ---------- */
const VIEWS = { cover: pageCover, home: pageHome, gates: pageGates, meeting: pageMeeting, map: pageMap, outputs: pageOutputs, people: pagePeople, docs: pageDocs };
function render() {
  const r = route(); nav();
  document.body.dataset.page = r;
  if (LMAP) { mapView = [LMAP.getCenter(), LMAP.getZoom()]; LMAP.remove(); LMAP = null; }
  document.getElementById('main').innerHTML = (VIEWS[r] || pageHome)();
  if (r === 'map') drawMap();
  const f = location.hash.split('?')[1]; if (f && document.getElementById(f)) document.getElementById(f).scrollIntoView({ block: 'start' });
}
function askName() {
  let n = localStorage.getItem(NKEY);
  if (!n) { n = (prompt('השם שיופיע ליד העדכונים שלך (אפשר להשאיר ריק):') || '').trim().slice(0, 60); localStorage.setItem(NKEY, n); }
  return n;
}
document.addEventListener('change', e => {
  const lay = e.target.closest('[data-layer]');
  if (lay) { mapLayers[lay.dataset.layer] = lay.checked; const g = LMAP?._groups?.[lay.dataset.layer]; if (g) lay.checked ? g.addTo(LMAP) : g.remove(); return; }
  const s = e.target.closest('[data-status]');
  if (s) save({ kind: 'status', ref: s.dataset.status, milestone: s.dataset.ms, title: 'סטטוס: ' + s.value, status: s.value, author: askName() });
});
document.addEventListener('click', async e => {
  const t = e.target;
  const ev = t.closest('.ev');
  if (ev) { const x = EVENTS[ev.dataset.ev]; document.getElementById('evd').innerHTML = `<time>${fmt(x.d)}</time> <b>${esc(x.t)}</b> <em style="color:${PARTIES[x.p].color}">${x.p} · ${x.k}</em>${x.x ? `<span>${esc(x.x)}</span>` : ''}<small>${src(x.src)}</small>`; }
  if (t.closest('[data-approve]')) { const id = t.closest('[data-approve]').dataset.approve; const cur = latestStatus(id + '-gate')?.status === 'אושר'; save({ kind: 'status', ref: id + '-gate', milestone: id, title: cur ? 'ביטול אישור שער' : 'השער אושר', status: cur ? 'ממתין' : 'אושר', party: 'עירייה', author: askName() }); }
  if (t.closest('[data-del]')) { if (confirm('להסיר את הרשומה? היא נשמרת במסד וניתנת לשחזור.')) removeEntry(t.closest('[data-del]').dataset.del); }
  if (t.closest('[data-ring]')) { const k = t.closest('[data-ring]').dataset.ring; document.querySelectorAll('.insights li').forEach(li => li.hidden = k && li.dataset.r !== k); document.querySelectorAll('[data-ring]').forEach(b => b.classList.toggle('on', b === t.closest('[data-ring]'))); }
  if (t.closest('[data-copy]')) { const k = t.closest('[data-copy]').dataset.copy; const list = k === 'qs' ? QUESTIONS : DECISIONS; await navigator.clipboard.writeText(list.map((q, i) => `${i + 1}. ${q}`).join('\n')); toast('הועתק, מוכן להדבקה.'); }
  if (t.id === 'share') { const u = location.origin + location.pathname; try { await navigator.share({ title: document.title, url: u }); } catch { await navigator.clipboard.writeText(u); toast('הקישור הועתק.'); } }
});
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('.ev')) { e.preventDefault(); e.target.closest('.ev').dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, fd = new FormData(f);
  if (f.classList.contains('map-f')) { save({ kind: 'note', ref: f.dataset.ref, milestone: 'm2', party: fd.get('party'), title: fd.get('title'), author: askName() }); return; }
  if (f.classList.contains('note-f')) { save({ kind: fd.get('kind'), milestone: f.dataset.ms, party: fd.get('party'), title: fd.get('title'), author: askName() }); return; }
  if (f.id === 'upf') {
    const file = fd.get('file'); let url = fd.get('url') || '';
    const btn = f.querySelector('button'); btn.disabled = true; btn.textContent = 'מעלה...';
    try {
      if (file && file.size) { if (file.size > 50 * 1024 * 1024) throw new Error('גדול מדי'); url = await upload(file); }
      if (!url) { toast('צריך קובץ או קישור.', true); return; }
      await save({ kind: 'deliverable', milestone: fd.get('milestone'), party: fd.get('party'), title: fd.get('title'), body: fd.get('body'), url, author: askName() });
      f.reset();
    } catch (err) { toast('ההעלאה נכשלה: ' + String(err.message || err).slice(0, 80), true); }
    finally { btn.disabled = false; btn.textContent = 'רישום התוצר'; }
  }
});
addEventListener('hashchange', () => { render(); scrollTo(0, 0); });
render(); syncBadge();
flush().then(pull).then(render);
