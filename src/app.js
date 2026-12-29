// Conti di Casa — spese di casa di Luca e Michela.
// startApp(store): store = { me, code, settings, items, snapshots, status,
//   setMe, saveSettings, put, del, createSnapshot, applyImport, onChange, demo }
import {
  trovaPossibiliDoppie, preparaRipetizione, mesiCollassati,
  pianoImportazione, applicazionePiano, snapshotDaStato,
} from './features.js';

export const VERSIONE = '1.3';

// Novità mostrate una volta, al primo avvio dopo l'aggiornamento (la più recente in cima).
export const NOVITA = [
  { v: '1.3', data: '29 dicembre 2026', cose: [
    '⚠️ Se una spesa sembra già segnata, l\'app te la mostra prima di salvarla: puoi tornare indietro o salvarla comunque.',
    '🔁 Da una spesa puoi toccare Ripeti spesa: si apre una copia con la data di oggi, da controllare prima di salvare.',
    '🗂️ Nella lista Spese il mese recente è aperto e quelli vecchi sono chiusi, con totale visibile; si aprono con un tocco.',
    '💾 Prima di ripristinare un backup vedi nuovi, aggiornati, invariati e conflitti; l\'app crea prima una copia automatica di sicurezza.',
    '🔄 Quando c\'è una versione nuova compare il pulsante per aggiornare, senza ricaricare mentre stai scrivendo.',
  ] },
  { v: '1.2', data: '14 dicembre 2026', cose: [
    'Dopo ogni aggiornamento compare questa finestra con le novità.',
    'Se l\'app era rimasta aperta, quando ci torni si aggiorna da sola alla versione nuova.',
    'Le novità si possono rileggere da Impostazioni → Novità.',
  ] },
  { v: '1.1', data: '14 dicembre 2026', cose: [
    '🗑️ Cestino: le spese cancellate finiscono in Impostazioni → Cestino, con chi le ha cancellate e quando, e si rimettono con un tocco.',
    '📝 Cronologia: aprendo una spesa vedi chi l\'ha aggiunta e ogni modifica, con il valore di prima e quello di dopo.',
    '💾 Promemoria: se non scarichi un backup da 30 giorni compare un avviso nella pagina Casa.',
  ] },
  { v: '1.0', data: '14 dicembre 2026', cose: ['Prima versione di Conti di Casa.'] },
];
const verNum = (v) => v.split('.').map(Number).reduce((a, x) => a * 1000 + x, 0);

export const CATEGORIE_BASE = [
  { id: 'spesa', nome: 'Spesa', e: '🛒' },
  { id: 'casa', nome: 'Affitto / mutuo', e: '🏠' },
  { id: 'bollette', nome: 'Bollette', e: '💡' },
  { id: 'pulizie', nome: 'Casa e pulizie', e: '🧽' },
  { id: 'auto', nome: 'Auto e moto', e: '🚗' },
  { id: 'fuori', nome: 'Cene fuori', e: '🍕' },
  { id: 'svago', nome: 'Svago', e: '🎬' },
  { id: 'viaggi', nome: 'Viaggi', e: '✈️' },
  { id: 'salute', nome: 'Salute', e: '💊' },
  { id: 'regali', nome: 'Regali', e: '🎁' },
  { id: 'altro', nome: 'Altro', e: '📦' },
];

export const SETTINGS_BASE = () => ({
  v: 1,
  nomi: { L: 'Luca', M: 'Michela' },
  div: { modo: 'stipendi', stipendi: { L: 1500, M: 1000 }, pctL: 60 },
  predef: 'prop',
  categorie: CATEGORIE_BASE.map((c) => ({ ...c })),
  fisse: [],
});

// ---------- utilità ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const EUR = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' });
const EUR0 = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
export const fmt = (c) => EUR.format((c || 0) / 100);
const fmt0 = (c) => (Math.abs(c) >= 100000 ? EUR0.format(c / 100) : EUR.format(c / 100));
export const parseEuro = (s) => {
  s = String(s || '').trim().replace(/[€\s]/g, '');
  if (!s) return 0;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(s);
  return isFinite(n) ? Math.round(n * 100) : 0;
};
const centsToInput = (c) => (c ? (c / 100).toFixed(2).replace('.', ',') : '');
const oggi = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const meseLabel = (m) => { const [y, mm] = m.split('-').map(Number); return `${MESI[mm - 1]} ${y}`; };
const meseCap = (m) => { const t = meseLabel(m); return t[0].toUpperCase() + t.slice(1); };
const addMese = (m, n) => { let [y, mm] = m.split('-').map(Number); mm += n; while (mm < 1) { mm += 12; y--; } while (mm > 12) { mm -= 12; y++; } return `${y}-${String(mm).padStart(2, '0')}`; };
const dataBreve = (d) => { const [y, m, g] = d.split('-').map(Number); const dt = new Date(y, m - 1, g); return dt.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' }); };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const altro = (p) => (p === 'L' ? 'M' : 'L');
const r1 = (n) => Math.round(n * 10) / 10;
const pctTxt = (n) => String(r1(n)).replace('.', ',');

// ---------- calcoli ----------
export const pctProp = (S) => {
  const d = S.div || {};
  if (d.modo === 'stipendi') {
    const a = +d.stipendi?.L || 0, b = +d.stipendi?.M || 0;
    if (a + b > 0) return r1((a / (a + b)) * 100);
    return 50;
  }
  return Math.max(0, Math.min(100, +d.pctL || 50));
};
export const pctDi = (S, modo, pers) => (modo === 'prop' ? pctProp(S) : modo === 'meta' ? 50 : modo === 'tuttoL' ? 100 : modo === 'tuttoM' ? 0 : Math.max(0, Math.min(100, +pers || 50)));
export const quote = (cents, pctL) => { const L = Math.round((cents * pctL) / 100); return { L, M: cents - L }; };
// Saldo di Luca: positivo = Michela deve a Luca.
export const saldoL = (items) => {
  let n = 0;
  for (const it of items) {
    if (it.tipo === 'rimborso') n += it.da === 'L' ? it.cents : -it.cents;
    else n += (it.pagato === 'L' ? it.cents : 0) - (it.quote?.L || 0);
  }
  return n;
};

export function startApp(store) {
  let S = store.settings;
  let tutti = store.items; // anche quelli nel cestino
  let items = tutti.filter((i) => !i.cest);
  let snapshots = store.snapshots || [];
  let status = store.status || { stato: store.demo ? 'demo' : 'offline', ultimoSync: null, errore: '' };
  const ui = { tab: 'casa', mese: oggi().slice(0, 7), q: '', cat: '', chi: '', mesiScelte: {} };
  const me = () => store.me;
  const nome = (p) => esc(S.nomi?.[p] || (p === 'L' ? 'Luca' : 'Michela'));
  const cat = (id) => S.categorie.find((c) => c.id === id) || { id, nome: 'Altro', e: '📦' };
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  const SEEN = `cc-visto-${store.code}`;
  const seenAt = +(ls.get(SEEN) || 0);
  const giaUsata = !!ls.get(SEEN);
  ls.set(SEEN, String(Date.now()));
  const BK = `cc-backup-${store.code}`, PRIMO = `cc-primo-${store.code}`, MESI_K = `cc-mesi-${store.code}`;
  try { ui.mesiScelte = JSON.parse(ls.get(MESI_K) || '{}') || {}; } catch { ui.mesiScelte = {}; }
  if (!ls.get(PRIMO)) ls.set(PRIMO, String(Date.now()));
  const giorniBackup = () => Math.floor((Date.now() - +(ls.get(BK) || ls.get(PRIMO))) / 86400000);
  const isNew = (it) => it.cr && it.cr.chi !== me() && it.cr.t > seenAt;

  const modoLabel = (it) => {
    const p = it.pctL;
    if (it.modo === 'meta') return 'metà e metà';
    if (it.modo === 'tuttoL') return `solo di ${nome('L')}`;
    if (it.modo === 'tuttoM') return `solo di ${nome('M')}`;
    if (it.modo === 'prop') return `stipendi ${pctTxt(p)}/${pctTxt(100 - p)}`;
    return `${pctTxt(p)}/${pctTxt(100 - p)}`;
  };

  // ---------- struttura ----------
  const root = document.getElementById('app');
  root.innerHTML = `
    <header class="top">
      <div class="brand"><span class="logo" aria-hidden="true">🏡</span><div><h1>Conti di Casa</h1><p class="sub" id="ciao"></p></div></div>
      <button class="sync" id="sync" aria-label="Stato sincronizzazione"><i></i><span></span></button>
    </header>
    <p class="stato-linea" id="statoLinea" role="status" aria-live="polite"></p>
    <main id="view"></main>
    <input type="file" id="fileRip" accept="application/json,.json" hidden>
    <button class="fab" id="fab" aria-label="Aggiungi una spesa"><svg viewBox="0 0 24 24" width="28" height="28"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button>
    <nav class="tabs" id="tabs">
      ${[['casa', 'Casa', '<path d="M4 11.5 12 5l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>'],
         ['spese', 'Spese', '<path d="M6 4h12v17l-3-2-3 2-3-2-3 2zM9 9h6M9 13h6"/>'],
         ['riepilogo', 'Riepilogo', '<path d="M5 20V11M12 20V5M19 20v-6"/>'],
         ['impostazioni', 'Impostazioni', '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>']]
        .map(([id, t, p]) => `<button data-tab="${id}"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${p}</svg><span>${t}</span></button>`).join('')}
    </nav>
    <div id="toast" role="status" aria-live="polite"></div>`;
  const view = $('#view');

  $('#tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) { ui.tab = b.dataset.tab; render(); window.scrollTo(0, 0); } });
  $('#fab').addEventListener('click', () => apriSpesa());
  $('#sync').addEventListener('click', () => toast(testoStato(true)));
  $('#fileRip').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) ripristina(file);
  });

  function ultimoSnapshot() {
    return [...snapshots].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))[0] || null;
  }
  function testoStato(dettaglio = false) {
    if (store.demo) return dettaglio ? 'Anteprima: i dati restano solo su questo telefono.' : 'Anteprima · dati solo su questo telefono';
    let base;
    if (status.stato === 'ok') base = status.ultimoSync
      ? `Sincronizzato · ultimo controllo ${new Date(status.ultimoSync).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}`
      : 'Sincronizzato';
    else if (status.stato === 'attesa') base = 'Salvato sul telefono · modifiche da inviare';
    else if (status.stato === 'errore') base = `Errore di sincronizzazione${status.errore ? ': ' + status.errore : ''} · dati sul telefono`;
    else base = 'Offline · dati salvati sul telefono';
    const snap = ultimoSnapshot();
    const backup = ls.get(BK) ? +ls.get(BK) : null;
    const extra = snap ? `ultima copia automatica ${quando(snap.createdAt)}`
      : backup ? `ultimo backup scaricato ${new Date(backup).toLocaleDateString('it-IT')}` : '';
    return extra ? `${base} · ${extra}` : base;
  }
  function aggiornaStato() {
    const el = $('#statoLinea');
    if (el) el.textContent = testoStato();
    document.documentElement.dataset.sync = store.demo ? 'demo' : status.stato === 'ok' ? 'ok' : status.stato === 'attesa' ? 'attesa' : 'offline';
  }

  // ---------- render ----------
  function render() {
    aggiornaStato();
    $('#ciao').innerHTML = `Ciao ${nome(me())} 👋`;
    $$('#tabs [data-tab]').forEach((b) => b.setAttribute('aria-current', b.dataset.tab === ui.tab ? 'page' : 'false'));
    $('#fab').hidden = ui.tab === 'impostazioni';
    if (ui.tab === 'casa') view.innerHTML = vCasa();
    else if (ui.tab === 'spese') { view.innerHTML = vSpese(); }
    else if (ui.tab === 'riepilogo') view.innerHTML = vRiepilogo();
    else view.innerHTML = vImpostazioni();
  }

  const spese = () => items.filter((i) => i.tipo !== 'rimborso');
  const ordinati = (arr) => [...arr].sort((a, b) => (b.data || '').localeCompare(a.data || '') || (b.cr?.t || 0) - (a.cr?.t || 0));

  function rigaSpesa(it) {
    if (it.tipo === 'rimborso') {
      return `<button class="row" data-open="${it.id}">
        <span class="ico ico-r">🤝</span>
        <span class="mid"><b>${nome(it.da)} ha dato a ${nome(it.a)}</b><small>${dataBreve(it.data)}${it.note ? ' · ' + esc(it.note) : ''}</small></span>
        <span class="amt"><b>${fmt(it.cents)}</b><small>pareggio</small></span>${isNew(it) ? '<em class="nuova">nuovo</em>' : ''}</button>`;
    }
    const c = cat(it.cat);
    return `<button class="row" data-open="${it.id}">
      <span class="ico">${c.e}</span>
      <span class="mid"><b>${esc(it.desc || c.nome)}</b><small>${dataBreve(it.data)} · <span class="who who-${it.pagato}">${nome(it.pagato)}</span> · ${modoLabel(it)}</small></span>
      <span class="amt"><b>${fmt(it.cents)}</b><small><span class="tL">${fmt(it.quote.L)}</span> · <span class="tM">${fmt(it.quote.M)}</span></small></span>${isNew(it) ? '<em class="nuova">nuova</em>' : ''}</button>`;
  }

  function cardSaldo() {
    const n = saldoL(items);
    const abs = Math.abs(n);
    if (abs < 1) return `<section class="hero pari"><p class="kicker">Saldo</p><h2>Siete pari ✨</h2><p class="muted">Nessuno deve niente a nessuno.</p></section>`;
    const deb = n > 0 ? 'M' : 'L', cred = altro(deb);
    const frase = deb === me() ? `Devi dare a ${nome(cred)}` : cred === me() ? `${nome(deb)} ti deve dare` : `${nome(deb)} deve dare a ${nome(cred)}`;
    return `<section class="hero hero-${cred}">
      <p class="kicker">Saldo</p>
      <div class="flow"><span class="pill pill-${deb}">${nome(deb)}</span><svg viewBox="0 0 40 12" width="40" height="12"><path d="M1 6h36m-6-5 6 5-6 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="pill pill-${cred}">${nome(cred)}</span></div>
      <p class="frase">${frase}</p>
      <p class="big">${fmt(abs)}</p>
      <button class="btn ghost" data-act="pareggia">Segna un pareggio</button>
    </section>`;
  }

  function statMese(m) {
    const arr = spese().filter((i) => (i.data || '').startsWith(m));
    const s = { tot: 0, qL: 0, qM: 0, pL: 0, pM: 0, n: arr.length, cat: {} };
    for (const i of arr) {
      s.tot += i.cents; s.qL += i.quote.L; s.qM += i.quote.M;
      if (i.pagato === 'L') s.pL += i.cents; else s.pM += i.cents;
      s.cat[i.cat] = (s.cat[i.cat] || 0) + i.cents;
    }
    return s;
  }

  function barraLM(a, b, labels = true) {
    const t = a + b || 1;
    return `<div class="bar2"><i class="bL" style="width:${(a / t) * 100}%"></i><i class="bM" style="width:${(b / t) * 100}%"></i></div>
      ${labels ? `<div class="bar2-lab"><span class="tL">${nome('L')} ${fmt(a)}</span><span class="tM">${nome('M')} ${fmt(b)}</span></div>` : ''}`;
  }

  function vCasa() {
    const m = oggi().slice(0, 7);
    const s = statMese(m);
    const novi = items.filter(isNew).length;
    const fisseMancanti = S.fisse.filter((f) => !spese().some((i) => i.fissa === f.id && (i.data || '').startsWith(m)));
    const ultime = ordinati(items).slice(0, 6);
    return `
      ${!store.demo && items.length && giorniBackup() >= 30 ? `<div class="warn"><span>💾 ${ls.get(BK) ? `Ultimo backup ${giorniBackup()} giorni fa` : 'Non hai ancora fatto un backup'}: scaricane uno per sicurezza.</span><button class="btn small-btn" data-act="backup">Scarica ora</button></div>` : ''}
      ${novi ? `<button class="news" data-tab-go="spese">🔔 ${novi === 1 ? '1 novità' : novi + ' novità'} da ${nome(altro(me()))}</button>` : ''}
      ${cardSaldo()}
      <section class="card">
        <div class="card-h"><h3>${meseCap(m)}</h3><span class="muted">${s.n} ${s.n === 1 ? 'spesa' : 'spese'}</span></div>
        <p class="tot">${fmt(s.tot)}</p>
        <p class="muted small">Quanto tocca a ciascuno questo mese</p>
        ${barraLM(s.qL, s.qM)}
      </section>
      ${fisseMancanti.length ? `<section class="card">
        <div class="card-h"><h3>Spese fisse da segnare</h3><span class="muted">${MESI[+m.slice(5)-1]}</span></div>
        <div class="chips-col">${fisseMancanti.map((f) => `<button class="fissa" data-fissa="${f.id}"><span>${cat(f.cat).e} ${esc(f.desc)}</span><b>${f.cents ? fmt(f.cents) : '—'}</b><span class="plus">+</span></button>`).join('')}</div>
      </section>` : ''}
      <section class="card">
        <div class="card-h"><h3>Ultimi movimenti</h3>${items.length ? '<button class="link" data-tab-go="spese">Vedi tutte</button>' : ''}</div>
        ${ultime.length ? `<div class="list">${ultime.map(rigaSpesa).join('')}</div>` : `<div class="empty"><p>🧾</p><p>Nessuna spesa ancora.<br>Tocca <b>+</b> per aggiungere la prima.</p></div>`}
      </section>
      <p class="hint">Divisione predefinita: <b>${S.predef === 'meta' ? 'metà e metà' : `secondo gli stipendi, ${nome('L')} ${pctTxt(pctProp(S))}% · ${nome('M')} ${pctTxt(100 - pctProp(S))}%`}</b></p>`;
  }

  function vSpese() {
    return `
      <div class="search"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg><input id="q" type="search" placeholder="Cerca una spesa…" value="${esc(ui.q)}" autocomplete="off"></div>
      <div class="chips scroll" id="fcat">
        <button class="chip" aria-pressed="${!ui.cat && !ui.chi}" data-fc="">Tutte</button>
        <button class="chip chipL" aria-pressed="${ui.chi === 'L'}" data-fchi="L">Pagate da ${nome('L')}</button>
        <button class="chip chipM" aria-pressed="${ui.chi === 'M'}" data-fchi="M">Pagate da ${nome('M')}</button>
        <button class="chip" aria-pressed="${ui.cat === '_rimb'}" data-fc="_rimb">🤝 Pareggi</button>
        ${S.categorie.map((c) => `<button class="chip" aria-pressed="${ui.cat === c.id}" data-fc="${c.id}">${c.e} ${esc(c.nome)}</button>`).join('')}
      </div>
      <div id="elenco">${elenco()}</div>`;
  }

  function elenco() {
    const q = ui.q.trim().toLowerCase();
    let arr = ordinati(items).filter((i) => {
      if (ui.cat === '_rimb') { if (i.tipo !== 'rimborso') return false; }
      else if (ui.cat && (i.tipo === 'rimborso' || i.cat !== ui.cat)) return false;
      if (ui.chi && (i.tipo === 'rimborso' || i.pagato !== ui.chi)) return false;
      if (q) { const t = `${i.desc || ''} ${i.note || ''} ${i.tipo === 'rimborso' ? 'pareggio rimborso' : cat(i.cat).nome}`.toLowerCase(); if (!t.includes(q)) return false; }
      return true;
    });
    if (!arr.length) return `<div class="empty"><p>🔍</p><p>${items.length ? 'Nessuna spesa trovata.' : 'Nessuna spesa ancora.'}</p></div>`;
    const gruppi = {};
    for (const i of arr) (gruppi[(i.data || '').slice(0, 7)] ||= []).push(i);
    const ricercaAttiva = !!(q || ui.cat || ui.chi);
    return mesiCollassati(gruppi, { meseCorrente: oggi().slice(0, 7), ricercaAttiva, scelte: ui.mesiScelte })
      .map(({ mese: m, items: g, totale: tot, aperto }) => `<section class="mgroup">
        <button class="mhead" ${ricercaAttiva ? 'aria-disabled="true"' : `data-mese-toggle="${m}"`} aria-expanded="${aperto}">
          <span class="mhead-t"><b>${meseCap(m)}</b><small>${g.length} ${g.length === 1 ? 'movimento' : 'movimenti'}</small></span>
          <span class="mhead-v"><b>${fmt(tot)}</b><span aria-hidden="true">${aperto ? '⌃' : '⌄'}</span></span>
        </button>
        ${aperto ? `<div class="list card">${g.map(rigaSpesa).join('')}</div>` : ''}
      </section>`).join('');
  }

  function vRiepilogo() {
    const m = ui.mese, s = statMese(m);
    const cats = Object.entries(s.cat).sort((a, b) => b[1] - a[1]);
    const max = cats[0]?.[1] || 1;
    const mesi = Array.from({ length: 6 }, (_, k) => addMese(m, k - 5));
    const st = mesi.map((x) => ({ m: x, s: statMese(x) }));
    const mx = Math.max(1, ...st.map((x) => x.s.tot));
    const diffL = s.pL - s.qL;
    return `
      <div class="mnav"><button class="icon" data-mese="-1" aria-label="Mese prima">‹</button><h2>${meseCap(m)}</h2><button class="icon" data-mese="1" aria-label="Mese dopo">›</button></div>
      <section class="card">
        <p class="kicker">Speso in casa</p>
        <p class="tot">${fmt(s.tot)}</p>
        <div class="grid2">
          <div class="box bxL"><small>Tocca a ${nome('L')}</small><b>${fmt(s.qL)}</b><small>ha pagato ${fmt(s.pL)}</small></div>
          <div class="box bxM"><small>Tocca a ${nome('M')}</small><b>${fmt(s.qM)}</b><small>ha pagato ${fmt(s.pM)}</small></div>
        </div>
        ${s.n ? `<p class="muted small center">${Math.abs(diffL) < 1 ? 'Questo mese avete pagato esattamente la vostra parte.' : diffL > 0 ? `Questo mese ${nome('L')} ha anticipato ${fmt(diffL)} in più della sua parte.` : `Questo mese ${nome('M')} ha anticipato ${fmt(-diffL)} in più della sua parte.`}</p>` : ''}
      </section>
      <section class="card">
        <h3>Per categoria</h3>
        ${cats.length ? `<div class="cats">${cats.map(([id, v]) => `<div class="catrow"><span class="cn">${cat(id).e} ${esc(cat(id).nome)}</span><span class="cv">${fmt(v)}</span><div class="cbar"><i style="width:${Math.max(2, (v / max) * 100)}%"></i></div></div>`).join('')}</div>` : '<p class="muted">Nessuna spesa in questo mese.</p>'}
      </section>
      <section class="card">
        <h3>Ultimi 6 mesi</h3>
        <div class="cols">${st.map((x) => `<div class="col${x.m === m ? ' on' : ''}" data-vai="${x.m}"><span class="cvv">${x.s.tot ? fmt0(x.s.tot).replace(/,\d\d/, '') : ''}</span><div class="cstack" style="height:${(x.s.tot / mx) * 100}%"><i class="bL" style="flex:${x.s.qL}"></i><i class="bM" style="flex:${x.s.qM}"></i></div><span class="cm">${MESI[+x.m.slice(5) - 1].slice(0, 3)}</span></div>`).join('')}</div>
        <div class="legend"><span><i class="bL"></i>quota ${nome('L')}</span><span><i class="bM"></i>quota ${nome('M')}</span></div>
      </section>`;
  }

  function vImpostazioni() {
    const p = pctProp(S);
    const link = store.inviteLink ? store.inviteLink(altro(me())) : '';
    return `
      <section class="card">
        <h3>Chi sei su questo telefono?</h3>
        <div class="seg" role="radiogroup">${['L', 'M'].map((x) => `<button role="radio" aria-checked="${me() === x}" class="seg-${x}" data-me="${x}">${nome(x)}</button>`).join('')}</div>
        <p class="muted small">Serve per proporre "pagato da" e per mostrarti le novità dell'altro.</p>
      </section>
      <section class="card">
        <h3>Come dividete le spese</h3>
        <div class="seg" role="radiogroup">
          <button role="radio" aria-checked="${S.div.modo === 'stipendi'}" data-divmodo="stipendi">Dagli stipendi</button>
          <button role="radio" aria-checked="${S.div.modo !== 'stipendi'}" data-divmodo="pct">Percentuale</button>
        </div>
        ${S.div.modo === 'stipendi' ? `
          <div class="grid2 mt">
            <label class="fld"><span>Stipendio di ${nome('L')}</span><div class="inp-eur"><input inputmode="decimal" id="stL" value="${S.div.stipendi.L || ''}"><i>€</i></div></label>
            <label class="fld"><span>Stipendio di ${nome('M')}</span><div class="inp-eur"><input inputmode="decimal" id="stM" value="${S.div.stipendi.M || ''}"><i>€</i></div></label>
          </div>` : `
          <label class="fld mt"><span>Parte di ${nome('L')}: <b id="pctv">${pctTxt(p)}%</b></span><input type="range" min="0" max="100" step="1" id="pctL" value="${p}"></label>`}
        <div class="split-prev mt" id="divprev">${anteprimaDiv(p)}</div>
        <p class="muted small">Cambiare questi valori vale per le spese nuove: quelle già segnate tengono la divisione con cui sono state salvate.</p>
        <h4>Nelle spese nuove proponi</h4>
        <div class="seg" role="radiogroup">
          <button role="radio" aria-checked="${S.predef !== 'meta'}" data-predef="prop">Stipendi</button>
          <button role="radio" aria-checked="${S.predef === 'meta'}" data-predef="meta">Metà e metà</button>
        </div>
      </section>
      <section class="card">
        <div class="card-h"><h3>Spese fisse</h3><button class="link" data-act="nuovaFissa">+ Aggiungi</button></div>
        <p class="muted small">Affitto, bollette, abbonamenti… ogni mese le trovi in Casa da segnare con un tocco.</p>
        ${S.fisse.length ? `<div class="list">${S.fisse.map((f) => `<button class="row" data-fissaedit="${f.id}"><span class="ico">${cat(f.cat).e}</span><span class="mid"><b>${esc(f.desc)}</b><small>pagata da ${nome(f.pagato)} · ${f.modo === 'prop' ? 'stipendi' : f.modo === 'meta' ? 'metà' : f.modo === 'pers' ? `${f.pers}/${100 - f.pers}` : f.modo === 'tuttoL' ? 'solo ' + nome('L') : 'solo ' + nome('M')}</small></span><span class="amt"><b>${f.cents ? fmt(f.cents) : 'variabile'}</b></span></button>`).join('')}</div>` : ''}
      </section>
      <section class="card">
        <div class="card-h"><h3>Categorie</h3><button class="link" data-act="nuovaCat">+ Aggiungi</button></div>
        <div class="chips wrap">${S.categorie.map((c) => `<button class="chip" data-catedit="${c.id}">${c.e} ${esc(c.nome)}</button>`).join('')}</div>
      </section>
      <section class="card">
        <h3>Nomi</h3>
        <div class="grid2">
          <label class="fld"><span>Primo</span><input id="nL" value="${nome('L')}"></label>
          <label class="fld"><span>Seconda</span><input id="nM" value="${nome('M')}"></label>
        </div>
      </section>
      ${link ? `<section class="card">
        <h3>Invita ${nome(altro(me()))}</h3>
        <p class="muted small">Mandale questo link: aprendolo entra nella vostra casa già come ${nome(altro(me()))}. Poi dal menu del browser sceglie "Aggiungi a schermata Home" / "Installa app".</p>
        <div class="row-btns"><a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(`Ecco l'app per i conti di casa 🏡 ${link}`)}">Manda su WhatsApp</a><button class="btn ghost" data-act="copia" data-link="${esc(link)}">Copia link</button></div>
      </section>` : ''}
      ${vCestino()}
      <section class="card">
        <h3>Backup</h3>
        <p class="muted small">I dati sono già al sicuro su Firebase e su entrambi i telefoni. Il backup è una copia in più.${store.demo ? '' : ` <b>${ls.get(BK) ? `Ultimo backup da questo telefono: ${new Date(+ls.get(BK)).toLocaleDateString('it-IT')}.` : 'Da questo telefono non hai ancora fatto un backup.'}</b>`}</p>
        <p class="muted small">${esc(testoStato())}</p>
        <div class="row-btns"><button class="btn ghost" data-act="backup">Scarica backup</button><button class="btn ghost" data-act="csv">Esporta per Excel</button><button class="btn ghost" data-act="ripristina">Ripristina backup</button></div>
        <h4>Copie automatiche di sicurezza</h4>
        <p class="muted small">Prima di ogni ripristino l'app ne crea una. Ne conserva al massimo cinque.</p>
        ${snapshots.length ? `<div class="list">${[...snapshots].sort((a, b) => b.createdAt - a.createdAt).map((sn) => `<div class="row snap-row">
          <span class="ico">💾</span>
          <span class="mid"><b>${quando(sn.createdAt)}</b><small>${esc(sn.reason || 'Copia automatica')} · ${sn.itemCount ?? sn.items?.length ?? 0} movimenti · creata da ${nome(sn.createdBy || 'L')}</small></span>
          <button class="btn small-btn primary" data-snapshot="${esc(sn.id)}">Ripristina</button>
        </div>`).join('')}</div>` : '<p class="muted small center">Nessuna copia automatica ancora.</p>'}
      </section>
      <section class="card">
        <h3>Aspetto</h3>
        <div class="seg" role="radiogroup">${[['auto', 'Automatico'], ['light', 'Chiaro'], ['dark', 'Scuro']].map(([v, t]) => `<button role="radio" aria-checked="${(ls.get('cc-tema') || 'auto') === v}" data-tema="${v}">${t}</button>`).join('')}</div>
      </section>
      <section class="card"><button class="btn ghost grow full" data-act="novita">✨ Novità delle versioni</button></section>
      <p class="hint">Conti di Casa ${VERSIONE}${store.demo ? ' · anteprima: i dati restano su questo telefono' : ''}</p>`;
  }

  function vCestino() {
    const c = tutti.filter((i) => i.cest).sort((a, b) => b.cest.t - a.cest.t);
    return `<section class="card">
      <div class="card-h"><h3>🗑️ Cestino</h3>${c.length ? '<button class="link danger-link" data-act="svuota">Svuota</button>' : ''}</div>
      <p class="muted small">Le spese cancellate finiscono qui, con chi le ha cancellate e quando. Da qui si rimettono con un tocco.</p>
      ${c.length ? `<div class="list">${c.map((i) => `<div class="row cest">
        <span class="ico">${i.tipo === 'rimborso' ? '🤝' : cat(i.cat).e}</span>
        <span class="mid"><b>${i.tipo === 'rimborso' ? `Pareggio ${nome(i.da)} → ${nome(i.a)}` : esc(i.desc || cat(i.cat).nome)} · ${fmt(i.cents)}</b><small>cancellata da <span class="who-${i.cest.chi}">${nome(i.cest.chi)}</span> il ${quando(i.cest.t)}</small></span>
        <span class="cest-btns"><button class="btn small-btn primary" data-ripr="${i.id}">Rimetti</button><button class="icon tiny-icon" data-per-sempre="${i.id}" aria-label="Elimina per sempre">✕</button></span></div>`).join('')}</div>` : '<p class="muted small center">Il cestino è vuoto.</p>'}
    </section>`;
  }
  const quando = (t) => new Date(t).toLocaleString('it-IT', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  // Descrive cosa è cambiato tra prima e dopo, per la cronologia
  function differenze(a, b) {
    const out = [];
    const v = {
      cents: ['importo', (x) => fmt(x)], desc: ['descrizione', (x) => (x ? `"${x}"` : '—')], cat: ['categoria', (x) => cat(x).nome],
      pagato: ['pagata da', (x) => S.nomi[x]], data: ['data', (x) => (x ? dataBreve(x) : '—')], note: ['nota', (x) => (x ? `"${x}"` : '—')],
      da: ['chi dà', (x) => S.nomi[x]],
    };
    for (const [k, [lab, f]] of Object.entries(v)) if (k in b && (a[k] ?? '') !== (b[k] ?? '')) out.push({ lab, da: f(a[k]), a: f(b[k]) });
    if (b.tipo !== 'rimborso' && (a.modo !== b.modo || a.pctL !== b.pctL)) out.push({ lab: 'divisione', da: modoLabel(a), a: modoLabel(b) });
    return out;
  }
  function vStoria(it) {
    const st = [...(it.storia || [])].reverse();
    const righe = st.map((h) => `<li><b class="who-${h.chi}">${nome(h.chi)}</b> <span class="muted">${quando(h.t)}</span><br>${h.tipo === 'ripristino' ? 'l\'ha tolta dal cestino' : (h.camb || []).map((c) => `${esc(c.lab)}: <s>${esc(c.da)}</s> → <b>${esc(c.a)}</b>`).join('<br>')}</li>`);
    if (it.cr) righe.push(`<li><b class="who-${it.cr.chi}">${nome(it.cr.chi)}</b> <span class="muted">${quando(it.cr.t)}</span><br>l'ha aggiunta</li>`);
    return `<details class="storia"><summary>Cronologia (${righe.length})</summary><ul>${righe.join('')}</ul></details>`;
  }

  function anteprimaDiv(p) {
    const q = quote(10000, p);
    return `<p class="small">Su una spesa di <b>100 €</b>: <span class="tL">${nome('L')} ${fmt(q.L)}</span> · <span class="tM">${nome('M')} ${fmt(q.M)}</span></p>${barraLM(q.L, q.M, false)}`;
  }

  // ---------- eventi della vista ----------
  view.addEventListener('click', async (e) => {
    const t = e.target.closest('button, a, [data-vai]');
    if (!t) return;
    const d = t.dataset;
    if (d.meseToggle) {
      const gruppiMesi = [...new Set(items.map((i) => (i.data || '').slice(0, 7)))].sort().reverse();
      const recente = gruppiMesi.includes(oggi().slice(0, 7)) ? oggi().slice(0, 7) : gruppiMesi[0];
      const apertoOra = d.meseToggle in ui.mesiScelte ? !!ui.mesiScelte[d.meseToggle] : d.meseToggle === recente;
      ui.mesiScelte[d.meseToggle] = !apertoOra;
      ls.set(MESI_K, JSON.stringify(ui.mesiScelte));
      render();
    }
    else if (d.snapshot) { const sn = snapshots.find((x) => x.id === d.snapshot); if (sn) anteprimaRipristino({ settings: sn.settings, items: sn.items, data: sn.createdAt, esatto: true, titolo: 'Ripristina copia automatica' }); }
    else if (d.open) { const it = items.find((i) => i.id === d.open); if (it) it.tipo === 'rimborso' ? apriRimborso(it) : apriSpesa(it); }
    else if (d.tabGo) { ui.tab = d.tabGo; render(); window.scrollTo(0, 0); }
    else if (d.fissa) { const f = S.fisse.find((x) => x.id === d.fissa); if (f) apriSpesa(null, f); }
    else if (d.fc !== undefined) { ui.cat = ui.cat === d.fc ? '' : d.fc; if (!d.fc) ui.chi = ''; render(); }
    else if (d.fchi) { ui.chi = ui.chi === d.fchi ? '' : d.fchi; render(); }
    else if (d.mese) { ui.mese = addMese(ui.mese, +d.mese); render(); }
    else if (d.vai) { ui.mese = d.vai; render(); }
    else if (d.me) { store.setMe(d.me); render(); }
    else if (d.divmodo) { S.div.modo = d.divmodo; if (d.divmodo === 'pct') S.div.pctL = Math.round(pctProp({ div: { ...S.div, modo: 'stipendi' } })); salvaS(); render(); }
    else if (d.predef) { S.predef = d.predef; salvaS(); render(); }
    else if (d.tema) { ls.set('cc-tema', d.tema); applicaTema(); render(); }
    else if (d.catedit) apriCategoria(S.categorie.find((c) => c.id === d.catedit));
    else if (d.fissaedit) apriSpesa(null, S.fisse.find((f) => f.id === d.fissaedit), true);
    else if (d.act === 'pareggia') apriRimborso();
    else if (d.act === 'novita') apriNovita(NOVITA);
    else if (d.act === 'nuovaCat') apriCategoria();
    else if (d.act === 'nuovaFissa') apriSpesa(null, null, true);
    else if (d.act === 'copia') { try { await navigator.clipboard.writeText(d.link); toast('Link copiato'); } catch { toast(d.link); } }
    else if (d.act === 'backup') { scarica(`conti-di-casa-${oggi()}.json`, JSON.stringify({ app: 'conti-di-casa', data: new Date().toISOString(), settings: S, items: tutti }, null, 1), 'application/json'); ls.set(BK, String(Date.now())); toast('Backup scaricato'); render(); }
    else if (d.ripr) { const it = tutti.find((i) => i.id === d.ripr); if (it) { const { cest, ...r } = it; r.storia = [...(it.storia || []), { chi: me(), t: Date.now(), tipo: 'ripristino' }]; store.put(r); toast('Rimessa a posto ✔'); } }
    else if (d.perSempre) { const it = tutti.find((i) => i.id === d.perSempre); if (it) chiedi('Eliminare per sempre? Non si potrà più recuperare.', 'Elimina per sempre', () => store.del(it.id)); }
    else if (d.act === 'svuota') chiedi(`Svuotare il cestino? ${tutti.filter((i) => i.cest).length} movimenti spariranno per sempre.`, 'Svuota', () => tutti.filter((i) => i.cest).forEach((i) => store.del(i.id)));
    else if (d.act === 'csv') esportaCSV();
    else if (d.act === 'ripristina') $('#fileRip').click();
  });
  view.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'q') { ui.q = t.value; $('#elenco').innerHTML = elenco(); }
    else if (t.id === 'pctL') { S.div.pctL = +t.value; $('#pctv').textContent = pctTxt(+t.value) + '%'; $('#divprev').innerHTML = anteprimaDiv(+t.value); }
    else if (t.id === 'stL' || t.id === 'stM') { S.div.stipendi[t.id.slice(2)] = parseEuro(t.value) / 100; $('#divprev').innerHTML = anteprimaDiv(pctProp(S)); }
  });
  view.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.id === 'pctL' || t.id === 'stL' || t.id === 'stM') salvaS();
    else if (t.id === 'nL' || t.id === 'nM') { const v = t.value.trim(); if (v) { S.nomi[t.id.slice(1)] = v; salvaS(); render(); } }
    else if (t.id === 'fileRip') { /* gestito dal selettore persistente fuori dalla vista */ }
  });

  function salvaS() { store.saveSettings(S); }

  // ---------- fogli (finestre dal basso) ----------
  function foglio(html, mount) {
    const w = document.createElement('div');
    w.className = 'sheet-wrap';
    w.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
    document.body.appendChild(w);
    document.body.classList.add('noscroll');
    requestAnimationFrame(() => w.classList.add('in'));
    const close = () => { w.classList.remove('in'); document.body.classList.remove('noscroll'); setTimeout(() => w.remove(), 220); };
    w.addEventListener('click', (e) => { if (e.target === w || e.target.closest('[data-close]')) close(); });
    const esc = (e) => { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc); } };
    document.addEventListener('keydown', esc);
    mount && mount($('.sheet', w), close);
    return close;
  }
  function chiedi(testo, si, cb, pericolo = true) {
    foglio(`<h2 class="sh-t">${testo}</h2><div class="row-btns end"><button class="btn ghost" data-close>Annulla</button><button class="btn ${pericolo ? 'danger' : 'primary'}" id="ok">${si}</button></div>`, (sh, close) => {
      $('#ok', sh).addEventListener('click', () => { close(); cb(); });
    });
  }

  // Spesa (o spesa fissa se asFissa)
  function apriSpesa(it = null, fissa = null, asFissa = false, ripeti = null) {
    const copia = ripeti ? preparaRipetizione(ripeti, oggi()) : null;
    const base = it || copia || fissa || {};
    const f = {
      cents: base.cents || 0, desc: base.desc || '', cat: base.cat || S.categorie[0]?.id || 'altro',
      pagato: base.pagato || me(), modo: base.modo || (S.predef === 'meta' ? 'meta' : 'prop'),
      pers: base.modo === 'pers' ? (base.pctL ?? base.pers ?? 50) : Math.round(pctProp(S)),
      data: it?.data || copia?.data || oggi(), note: it?.note || '',
    };
    if (asFissa && fissa) f.pers = fissa.pers ?? 50;
    const titolo = asFissa ? (fissa ? 'Spesa fissa' : 'Nuova spesa fissa') : it ? 'Modifica spesa' : ripeti ? 'Ripeti spesa' : fissa ? esc(fissa.desc) : 'Nuova spesa';
    const modi = [['prop', `Stipendi`, () => `${pctTxt(pctProp(S))}/${pctTxt(100 - pctProp(S))}`], ['meta', 'Metà', () => '50/50'], ['pers', 'A scelta', () => `${f.pers}/${100 - f.pers}`], ['tuttoL', `Solo ${nome('L')}`, () => '100/0'], ['tuttoM', `Solo ${nome('M')}`, () => '0/100']];
    foglio(`
      <div class="sh-head"><h2 class="sh-t">${titolo}</h2><button class="icon" data-close aria-label="Chiudi">✕</button></div>
      <label class="amount"><input id="fImp" inputmode="decimal" placeholder="0,00" value="${centsToInput(f.cents)}" autocomplete="off"><span>€</span></label>
      ${asFissa ? '<p class="muted small center">Se l\'importo cambia ogni mese (bollette) lascialo vuoto.</p>' : ''}
      <input class="txt" id="fDesc" placeholder="Cosa avete pagato?" value="${esc(f.desc)}" maxlength="80" autocomplete="off">
      <div class="lab">Categoria</div>
      <div class="chips scroll" id="fCat">${S.categorie.map((c) => `<button class="chip" data-v="${c.id}" aria-pressed="${f.cat === c.id}">${c.e} ${esc(c.nome)}</button>`).join('')}</div>
      <div class="lab">Chi ha pagato</div>
      <div class="seg" id="fChi">${['L', 'M'].map((x) => `<button class="seg-${x}" data-v="${x}" aria-checked="${f.pagato === x}" role="radio">${nome(x)}</button>`).join('')}</div>
      <div class="lab">Come si divide</div>
      <div class="modi" id="fModo">${modi.map(([v, t, s]) => `<button data-v="${v}" aria-pressed="${f.modo === v}"><b>${t}</b><small data-s="${v}">${s()}</small></button>`).join('')}</div>
      <div id="fPersBox" ${f.modo === 'pers' ? '' : 'hidden'}><input type="range" min="0" max="100" step="5" id="fPers" value="${f.pers}"><div class="bar2-lab"><span class="tL">${nome('L')} <b id="fPL">${f.pers}%</b></span><span class="tM">${nome('M')} <b id="fPM">${100 - f.pers}%</b></span></div></div>
      <div class="prev" id="fPrev"></div>
      ${asFissa ? '' : `<div class="grid2 mt"><label class="fld"><span>Data</span><input type="date" id="fData" value="${f.data}"></label><label class="fld"><span>Nota</span><input id="fNote" value="${esc(f.note)}" placeholder="facoltativa"></label></div>`}
      ${ripeti ? '<p class="muted small center">Copia non ancora salvata: controlla data e importo, poi tocca Aggiungi spesa.</p>' : ''}
      <div class="row-btns end mt">${it ? '<button class="btn ghost" id="fRipeti">🔁 Ripeti spesa</button>' : ''}${it || (asFissa && fissa) ? '<button class="btn danger-ghost" id="fDel">Elimina</button>' : ''}<button class="btn primary grow" id="fOk">${it ? 'Salva modifiche' : asFissa ? 'Salva spesa fissa' : 'Aggiungi spesa'}</button></div>
      ${it ? vStoria(it) : ''}
    `, (sh, close) => {
      const imp = $('#fImp', sh);
      const prev = () => {
        const c = parseEuro(imp.value);
        const p = pctDi(S, f.modo, f.pers);
        const q = quote(c || 10000, p);
        $('#fPrev', sh).innerHTML = c ? `<div class="prev-row"><span class="tL">${nome('L')} <b>${fmt(q.L)}</b></span><span class="tM">${nome('M')} <b>${fmt(q.M)}</b></span></div>${barraLM(q.L, q.M, false)}` : `<p class="muted small center">Scrivi l'importo per vedere quanto tocca a ciascuno</p>`;
        $('[data-s="pers"]', sh).textContent = `${f.pers}/${100 - f.pers}`;
      };
      prev();
      if (!it && !fissa) setTimeout(() => imp.focus(), 250);
      imp.addEventListener('input', prev);
      $('#fCat', sh).addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; f.cat = b.dataset.v; $$('#fCat .chip', sh).forEach((x) => x.setAttribute('aria-pressed', x === b)); });
      $('#fChi', sh).addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; f.pagato = b.dataset.v; $$('#fChi button', sh).forEach((x) => x.setAttribute('aria-checked', x === b)); });
      $('#fModo', sh).addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; f.modo = b.dataset.v; $$('#fModo button', sh).forEach((x) => x.setAttribute('aria-pressed', x === b)); $('#fPersBox', sh).hidden = f.modo !== 'pers'; prev(); });
      $('#fPers', sh).addEventListener('input', (e) => { f.pers = +e.target.value; $('#fPL', sh).textContent = f.pers + '%'; $('#fPM', sh).textContent = 100 - f.pers + '%'; prev(); });
      let salvando = false;
      $('#fRipeti', sh)?.addEventListener('click', (e) => {
        e.currentTarget.disabled = true;
        close();
        setTimeout(() => apriSpesa(null, null, false, it), 240);
      });
      $('#fOk', sh).addEventListener('click', () => {
        if (salvando) return;
        const c = parseEuro(imp.value);
        const desc = $('#fDesc', sh).value.trim();
        if (asFissa) {
          if (!desc) { scuoti($('#fDesc', sh)); return; }
          salvando = true; $('#fOk', sh).disabled = true;
          const nf = { id: fissa?.id || newId(), desc, cents: c, cat: f.cat, pagato: f.pagato, modo: f.modo, pers: f.pers };
          S.fisse = fissa ? S.fisse.map((x) => (x.id === fissa.id ? nf : x)) : [...S.fisse, nf];
          salvaS(); close(); render(); toast('Spesa fissa salvata');
          return;
        }
        if (!c) { scuoti(imp); imp.focus(); return; }
        const pctL = pctDi(S, f.modo, f.pers);
        const rec = {
          id: it?.id || newId(), tipo: 'spesa', desc, cents: c, cat: f.cat, pagato: f.pagato, modo: f.modo, pctL, quote: quote(c, pctL),
          data: $('#fData', sh).value || oggi(), note: $('#fNote', sh).value.trim(),
          cr: it?.cr || { chi: me(), t: Date.now() },
        };
        if (fissa) rec.fissa = fissa.id; else if (it?.fissa) rec.fissa = it.fissa;
        if (it) {
          const camb = differenze(it, rec);
          if (!camb.length) { close(); return; }
          rec.md = { chi: me(), t: Date.now() };
          rec.storia = [...(it.storia || []), { chi: me(), t: Date.now(), camb }];
        }
        const salva = () => {
          if (salvando) return;
          salvando = true;
          const ok = $('#fOk', sh); if (ok) ok.disabled = true;
          store.put(rec); close();
          toast(it ? 'Spesa aggiornata' : `Aggiunta: ${fmt(c)}`, store.demo ? null : { t: 'Avvisa su WhatsApp', fn: () => avvisa(rec) });
        };
        const doppie = trovaPossibiliDoppie(rec, items, { escludiId: it?.id || null });
        if (!doppie.length) { salva(); return; }
        const d0 = doppie[0].item;
        foglio(`
          <h2 class="sh-t">⚠️ Sembra già segnata</h2>
          <p>Questa spesa somiglia molto a una già presente${d0.pagato !== rec.pagato ? `, segnata come pagata da ${nome(d0.pagato)}` : ''}:</p>
          <div class="dup-box">
            <b>${esc(d0.desc || cat(d0.cat).nome)} · ${fmt(d0.cents)}</b>
            <span>${dataBreve(d0.data)} · ${cat(d0.cat).e} ${esc(cat(d0.cat).nome)} · pagata da ${nome(d0.pagato)} · ${modoLabel(d0)}</span>
            ${d0.note ? `<span>Nota: ${esc(d0.note)}</span>` : ''}
          </div>
          <p class="muted small">Se è la stessa spesa, torna indietro. Se è davvero un'altra spesa uguale, puoi salvarla comunque.</p>
          <div class="row-btns end mt">
            <button class="btn ghost grow" data-close>Torna indietro</button>
            <button class="btn primary grow" id="dupOk">Salva comunque</button>
          </div>`, (sh2, close2) => {
          $('#dupOk', sh2).addEventListener('click', (e) => {
            e.currentTarget.disabled = true;
            close2();
            salva();
          });
        });
      });
      $('#fDel', sh)?.addEventListener('click', () => {
        if (asFissa) { chiedi(`Eliminare la spesa fissa "${esc(fissa.desc)}"?`, 'Elimina', () => { S.fisse = S.fisse.filter((x) => x.id !== fissa.id); salvaS(); close(); render(); }); return; }
        chiedi('Spostare questa spesa nel cestino?', 'Sposta nel cestino', () => { store.put({ ...it, cest: { chi: me(), t: Date.now() } }); close(); toast('Spesa nel cestino', { t: 'Annulla', fn: () => store.put(it) }); });
      });
    });
  }

  function apriRimborso(it = null) {
    const n = saldoL(items);
    const f = { da: it?.da || (n > 0 ? 'M' : n < 0 ? 'L' : altro(me())), cents: it?.cents ?? Math.abs(n), data: it?.data || oggi(), note: it?.note || '' };
    foglio(`
      <div class="sh-head"><h2 class="sh-t">${it ? 'Pareggio' : 'Segna un pareggio'}</h2><button class="icon" data-close aria-label="Chiudi">✕</button></div>
      <p class="muted small">Quando uno dà dei soldi all'altro per sistemare il saldo.</p>
      <div class="seg" id="rDa">${['M', 'L'].map((x) => `<button data-v="${x}" class="seg-${x}" role="radio" aria-checked="${f.da === x}">${nome(x)} dà a ${nome(altro(x))}</button>`).join('')}</div>
      <label class="amount"><input id="rImp" inputmode="decimal" value="${centsToInput(f.cents)}" placeholder="0,00"><span>€</span></label>
      <div class="grid2"><label class="fld"><span>Data</span><input type="date" id="rData" value="${f.data}"></label><label class="fld"><span>Nota</span><input id="rNote" value="${esc(f.note)}" placeholder="es. bonifico"></label></div>
      <div class="row-btns end mt">${it ? '<button class="btn danger-ghost" id="rDel">Elimina</button>' : ''}<button class="btn primary grow" id="rOk">${it ? 'Salva' : 'Segna pareggio'}</button></div>
      ${it ? vStoria(it) : ''}
    `, (sh, close) => {
      $('#rDa', sh).addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; f.da = b.dataset.v; $$('#rDa button', sh).forEach((x) => x.setAttribute('aria-checked', x === b)); });
      let salvandoR = false;
      $('#rOk', sh).addEventListener('click', (e) => {
        if (salvandoR) return;
        const c = parseEuro($('#rImp', sh).value);
        if (!c) { scuoti($('#rImp', sh)); return; }
        salvandoR = true; e.currentTarget.disabled = true;
        const rec = { id: it?.id || newId(), tipo: 'rimborso', da: f.da, a: altro(f.da), cents: c, data: $('#rData', sh).value || oggi(), note: $('#rNote', sh).value.trim(), cr: it?.cr || { chi: me(), t: Date.now() } };
        if (it) { const camb = differenze(it, rec); if (!camb.length) { close(); return; } rec.md = { chi: me(), t: Date.now() }; rec.storia = [...(it.storia || []), { chi: me(), t: Date.now(), camb }]; }
        store.put(rec); close(); toast(it ? 'Pareggio aggiornato' : 'Pareggio segnato 🤝');
      });
      $('#rDel', sh)?.addEventListener('click', () => chiedi('Spostare questo pareggio nel cestino?', 'Sposta nel cestino', () => { store.put({ ...it, cest: { chi: me(), t: Date.now() } }); close(); toast('Pareggio nel cestino', { t: 'Annulla', fn: () => store.put(it) }); }));
    });
  }

  function apriCategoria(c = null) {
    const EMOJI = ['🛒', '🏠', '💡', '🔥', '💧', '📶', '🧽', '🚗', '⛽', '🍕', '☕', '🎬', '✈️', '💊', '🎁', '🐶', '👕', '🛠️', '🪴', '📚', '💳', '🏍️', '🎉', '📦'];
    let e = c?.e || '📦';
    foglio(`
      <div class="sh-head"><h2 class="sh-t">${c ? 'Modifica categoria' : 'Nuova categoria'}</h2><button class="icon" data-close aria-label="Chiudi">✕</button></div>
      <input class="txt" id="cNome" value="${esc(c?.nome || '')}" placeholder="Nome della categoria" maxlength="30">
      <div class="emo" id="cE">${EMOJI.map((x) => `<button data-v="${x}" aria-pressed="${x === e}">${x}</button>`).join('')}</div>
      <div class="row-btns end mt">${c ? '<button class="btn danger-ghost" id="cDel">Elimina</button>' : ''}<button class="btn primary grow" id="cOk">Salva</button></div>
    `, (sh, close) => {
      $('#cE', sh).addEventListener('click', (ev) => { const b = ev.target.closest('[data-v]'); if (!b) return; e = b.dataset.v; $$('#cE button', sh).forEach((x) => x.setAttribute('aria-pressed', x === b)); });
      $('#cOk', sh).addEventListener('click', () => {
        const n = $('#cNome', sh).value.trim(); if (!n) { scuoti($('#cNome', sh)); return; }
        if (c) S.categorie = S.categorie.map((x) => (x.id === c.id ? { ...x, nome: n, e } : x));
        else S.categorie = [...S.categorie, { id: newId(), nome: n, e }];
        salvaS(); close(); render();
      });
      $('#cDel', sh)?.addEventListener('click', () => {
        const usata = items.some((i) => i.cat === c.id);
        chiedi(usata ? `Eliminare "${esc(c.nome)}"? Le spese già segnate la mantengono, ma non potrai più sceglierla.` : `Eliminare "${esc(c.nome)}"?`, 'Elimina', () => { S.categorie = S.categorie.filter((x) => x.id !== c.id); salvaS(); close(); render(); });
      });
    });
  }

  function apriNovita(lista, nuove = false) {
    foglio(`
      <div class="sh-head"><h2 class="sh-t">${nuove ? '✨ Novità dell\'aggiornamento' : '✨ Novità delle versioni'}</h2><button class="icon" data-close aria-label="Chiudi">✕</button></div>
      ${lista.map((n) => `<div class="nov"><p class="nov-v">Versione ${n.v} <span class="muted">· ${n.data}</span></p><ul>${n.cose.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></div>`).join('')}
      <div class="row-btns end mt"><button class="btn primary grow" data-close>${nuove ? 'Ho capito' : 'Chiudi'}</button></div>`);
  }
  function controllaNovita() {
    const K = 'cc-novita';
    const vista = ls.get(K);
    ls.set(K, VERSIONE);
    if (store.demo) return;
    // chi la apriva già da prima (versione 1.0, senza questo segno) conta come "visto 1.0"
    const base = vista || (giaUsata ? '1.0' : null);
    if (!base) return; // primo avvio in assoluto: niente novità
    const nuove = NOVITA.filter((n) => verNum(n.v) > verNum(base));
    if (nuove.length) setTimeout(() => apriNovita(nuove, true), 400);
  }

  // ---------- varie ----------
  function scuoti(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
  let tt;
  function toast(msg, azione) {
    const t = $('#toast');
    t.innerHTML = `<span>${esc(msg)}</span>${azione ? `<button>${esc(azione.t)}</button>` : ''}`;
    if (azione) $('button', t).onclick = () => { azione.fn(); t.classList.remove('on'); };
    t.classList.add('on');
    clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), azione ? 10000 : 2800);
  }
  function avvisa(rec) {
    const testo = `${S.nomi[me()]} ha aggiunto una spesa: ${rec.desc || cat(rec.cat).nome} ${fmt(rec.cents)} 🏡 ${store.appLink || ''}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(testo)}`, '_blank');
  }
  function scarica(nomeFile, testo, tipo) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([testo], { type: tipo }));
    a.download = nomeFile; document.body.appendChild(a); a.click(); a.remove();
  }
  function esportaCSV() {
    const r = [['Data', 'Tipo', 'Descrizione', 'Categoria', 'Importo', 'Pagato da', `Quota ${S.nomi.L}`, `Quota ${S.nomi.M}`, 'Divisione', 'Nota']];
    for (const i of ordinati(items).reverse()) {
      const e = (c) => (c / 100).toFixed(2).replace('.', ',');
      if (i.tipo === 'rimborso') r.push([i.data, 'Pareggio', `${S.nomi[i.da]} dà a ${S.nomi[i.a]}`, '', e(i.cents), S.nomi[i.da], '', '', '', i.note || '']);
      else r.push([i.data, 'Spesa', i.desc || '', cat(i.cat).nome, e(i.cents), S.nomi[i.pagato], e(i.quote.L), e(i.quote.M), modoLabel(i), i.note || '']);
    }
    scarica(`conti-di-casa-${oggi()}.csv`, '﻿' + r.map((x) => x.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n'), 'text/csv');
  }
  function rigaAnteprima(it) {
    if (!it || typeof it !== 'object') return 'Movimento non valido';
    if (it.tipo === 'rimborso') return `Pareggio ${nome(it.da)} → ${nome(it.a)} · ${fmt(it.cents)} · ${it.data || ''}`;
    return `${esc(it.desc || cat(it.cat).nome)} · ${fmt(it.cents)} · ${it.data || ''} · pagata da ${nome(it.pagato)}${it.cest ? ' · nel cestino' : ''}`;
  }

  function anteprimaRipristino({ settings: settingsFile, items: itemsFile, data, esatto = false, titolo = 'Ripristina backup' }) {
    if (!Array.isArray(itemsFile)) { toast('Questo file non è un backup di Conti di Casa'); return; }
    const piano = pianoImportazione({
      settingsAttuali: S, itemsAttuali: tutti, settingsFile, itemsFile, esatto,
    });
    const c = piano.conteggi;
    const esempiConflitti = piano.conflitti.slice(0, 5);
    foglio(`
      <div class="sh-head"><h2 class="sh-t">${titolo}</h2><button class="icon" data-close aria-label="Chiudi">✕</button></div>
      <p class="muted small">${data ? `Copia del ${quando(+data || Date.parse(data))}. ` : ''}Finché non tocchi <b>Applica</b>, non cambia nulla. Prima di applicare creo una copia automatica di sicurezza dei dati attuali; se la copia non riesce, non applico niente.</p>
      <div class="imp-grid">
        <div><b>${c.nuovi}</b><span>Nuovi</span></div>
        <div><b>${c.aggiornati}</b><span>Aggiornati</span></div>
        <div><b>${c.invariati}</b><span>Invariati</span></div>
        <div class="${c.conflitti ? 'imp-warn' : ''}"><b>${c.conflitti}</b><span>Conflitti</span></div>
      </div>
      ${esatto
        ? `<p class="muted small">Ripristino esatto: <b>${c.daRimuovere}</b> movimenti successivi a questa copia verranno rimossi.</p>`
        : `<p class="muted small"><b>${c.restano}</b> movimenti attuali non sono nel backup e resteranno come sono.</p>`}
      ${piano.diffSettings.length ? `<div class="imp-box"><b>Impostazioni diverse</b><ul>${piano.diffSettings.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        <label class="check"><input type="checkbox" id="impSettings" checked> Applica anche queste impostazioni</label></div>`
        : '<p class="muted small">Impostazioni uguali a quelle attuali.</p>'}
      ${c.conflitti ? `<div class="imp-box warn-box"><b>Conflitti non sovrascritti in automatico</b>
        <ul>${esempiConflitti.map((x) => `<li>${rigaAnteprima(x.item)}<br><small>${esc(x.motivo)}</small></li>`).join('')}</ul>
        ${c.conflitti > 5 ? `<p class="muted small">…e altri ${c.conflitti - 5}.</p>` : ''}
        <label class="check"><input type="checkbox" id="impConflitti"> Applica anche i conflitti validi, sovrascrivendo quelli attuali</label></div>` : ''}
      <p class="muted small" id="impStato">${esc(testoStato())}</p>
      <div class="row-btns end mt">
        <button class="btn ghost grow" data-close>Annulla</button>
        <button class="btn primary grow" id="impOk">Applica</button>
      </div>`, (sh, close) => {
      let applicando = false, fase = 'copia';
      $('#impOk', sh).addEventListener('click', async (e) => {
        if (applicando) return;
        applicando = true;
        e.currentTarget.disabled = true;
        const stato = $('#impStato', sh);
        try {
          if (!store.createSnapshot || !store.applyImport) throw new Error('copia di sicurezza non disponibile');
          stato.textContent = 'Creo la copia automatica di sicurezza…';
          const snap = snapshotDaStato({
            id: `snap-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
            settings: S, items: tutti, chi: me(), t: Date.now(),
            motivo: esatto ? 'Prima di ripristinare una copia automatica' : 'Prima di ripristinare un backup',
          });
          await store.createSnapshot(snap);
          const applicazione = applicazionePiano(piano, {
            applicaSettings: $('#impSettings', sh)?.checked !== false,
            applicaConflitti: !!$('#impConflitti', sh)?.checked,
          });
          fase = 'applica';
          stato.textContent = 'Applico le modifiche…';
          await store.applyImport(applicazione);
          if (applicazione.settings) S = { ...SETTINGS_BASE(), ...applicazione.settings };
          close();
          render();
          toast(esatto ? 'Copia automatica ripristinata ✔' : 'Backup ripristinato ✔');
        } catch (err) {
          console.error(err);
          applicando = false;
          e.currentTarget.disabled = false;
          stato.textContent = fase === 'copia'
            ? 'Non ho applicato niente: la copia di sicurezza non è riuscita. Controlla la connessione e riprova.'
            : 'La copia di sicurezza è stata creata, ma l\'applicazione si è interrotta. Controlla la connessione: puoi riprovare o ripristinare la copia appena creata.';
          toast(fase === 'copia' ? 'Ripristino non riuscito: niente è stato applicato' : 'Applicazione interrotta: copia di sicurezza disponibile');
        }
      });
    });
  }

  async function ripristina(file) {
    try {
      const j = JSON.parse(await file.text());
      if (j.app !== 'conti-di-casa' || !Array.isArray(j.items)) throw 0;
      anteprimaRipristino({ settings: j.settings, items: j.items, data: j.data, esatto: false, titolo: 'Ripristina backup' });
    } catch { toast('Questo file non è un backup di Conti di Casa'); }
  }
  function applicaTema() { const t = ls.get('cc-tema') || 'auto'; if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t; }
  applicaTema();

  // ---------- aggiornamenti dall'altro telefono ----------
  store.onChange(({ settings, items: nuovi, snapshots: nuoviSnap, status: nuovoStato }) => {
    if (settings) S = settings;
    if (nuovi) { tutti = nuovi; items = tutti.filter((i) => !i.cest); }
    if (nuoviSnap) snapshots = nuoviSnap;
    if (nuovoStato) status = nuovoStato;
    aggiornaStato();
    if (nuovoStato && !settings && !nuovi && !nuoviSnap) return;
    // non ridisegnare sotto le dita mentre si scrive nelle impostazioni o nella ricerca
    const a = document.activeElement;
    if (a && view.contains(a) && (a.tagName === 'INPUT')) { if (ui.tab === 'spese') $('#elenco').innerHTML = elenco(); return; }
    render();
  });

  render();
  controllaNovita();
}
