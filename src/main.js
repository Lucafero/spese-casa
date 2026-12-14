// Avvio: legge il codice della casa dal link, si collega a Firebase (con copia sul telefono per l'offline) e avvia l'app.
// Senza codice e fuori da GitHub Pages parte l'anteprima, con i dati solo su questo telefono.
import { initializeApp } from 'firebase/app';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, collection, setDoc, deleteDoc, onSnapshot } from 'firebase/firestore';
import { startApp, SETTINGS_BASE, quote } from './app.js';

const firebaseConfig = {
  apiKey: 'AIzaSyA8O1yktVgans0148h63o7kmRlFwkexBeI',
  authDomain: 'viaggi-in-moto-be45b.firebaseapp.com',
  projectId: 'viaggi-in-moto-be45b',
  storageBucket: 'viaggi-in-moto-be45b.firebasestorage.app',
  messagingSenderId: '1017066358983',
  appId: '1:1017066358983:web:1e7e590a31776ba71d16e2',
};

const boot = document.getElementById('boot');
const say = (t) => { if (boot) boot.querySelector('p').textContent = t; };
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
const LSC = 'cc-casa', LSI = 'cc-io';

// Link d'invito: #c=CODICE&io=L oppure &io=M
const h = new URLSearchParams(location.hash.slice(1));
let code = h.get('c');
if (code) {
  ls.set(LSC, code);
  if (h.get('io') === 'L' || h.get('io') === 'M') ls.set(LSI, h.get('io'));
  history.replaceState(null, '', location.pathname);
} else code = ls.get(LSC);

const baseUrl = location.origin + location.pathname.replace(/index\.html$/, '');

// Se il telefono non sa ancora chi è, lo chiede (una volta sola).
function chiediChi(nomi) {
  return new Promise((res) => {
    const io = ls.get(LSI);
    if (io === 'L' || io === 'M') return res(io);
    if (!boot) return res('L');
    boot.innerHTML = `<div class="boot-in"><div class="logo-big">🏡</div><h1>Conti di Casa</h1><p>Chi sei su questo telefono?</p>
      <div class="boot-btns"><button data-io="L" class="seg-L">${nomi.L}</button><button data-io="M" class="seg-M">${nomi.M}</button></div></div>`;
    boot.addEventListener('click', (e) => { const b = e.target.closest('[data-io]'); if (b) { ls.set(LSI, b.dataset.io); res(b.dataset.io); } });
  });
}

function makeStore(base) {
  let cb = () => {};
  return {
    ...base,
    me: ls.get(LSI) || 'L',
    setMe(p) { this.me = p; ls.set(LSI, p); },
    onChange(f) { cb = f; },
    emit(x) { cb(x); },
  };
}

// ---------- anteprima (senza Firebase) ----------
function demoData() {
  const S = SETTINGS_BASE();
  const m = new Date(); const ym = (k) => { const d = new Date(m.getFullYear(), m.getMonth() + k, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
  const t = Date.now();
  S.fisse = [
    { id: 'f1', desc: 'Affitto', cents: 75000, cat: 'casa', pagato: 'L', modo: 'prop', pers: 50 },
    { id: 'f2', desc: 'Luce e gas', cents: 0, cat: 'bollette', pagato: 'M', modo: 'prop', pers: 50 },
    { id: 'f3', desc: 'Internet WindTre', cents: 2999, cat: 'bollette', pagato: 'L', modo: 'meta', pers: 50 },
  ];
  const mk = (id, desc, c, cat, pagato, modo, data, extra = {}) => { const pctL = modo === 'meta' ? 50 : modo === 'prop' ? 60 : modo === 'tuttoL' ? 100 : modo === 'tuttoM' ? 0 : extra.pctL; return { id, tipo: 'spesa', desc, cents: c, cat, pagato, modo, pctL, quote: quote(c, pctL), data, note: '', cr: { chi: pagato, t: t - 86400000 * 3 }, ...extra }; };
  const d = (k, g) => `${ym(k)}-${String(g).padStart(2, '0')}`;
  const items = [
    mk('d1', 'Affitto', 75000, 'casa', 'L', 'prop', d(0, 1), { fissa: 'f1' }),
    mk('d2', 'Esselunga', 8640, 'spesa', 'M', 'prop', d(0, 3)),
    mk('d3', 'Pizza da Gigi', 4200, 'fuori', 'L', 'meta', d(0, 6)),
    mk('d4', 'Detersivi e carta', 2315, 'pulizie', 'M', 'prop', d(0, 8)),
    mk('d5', 'Regalo compleanno mamma', 6000, 'regali', 'L', 'tuttoL', d(0, 9)),
    mk('d6', 'Lidl', 5430, 'spesa', 'L', 'prop', d(0, 11)),
    mk('p1', 'Affitto', 75000, 'casa', 'L', 'prop', d(-1, 1), { fissa: 'f1' }),
    mk('p2', 'Bolletta luce e gas', 13800, 'bollette', 'M', 'prop', d(-1, 12), { fissa: 'f2' }),
    mk('p3', 'Spesa grande', 12370, 'spesa', 'M', 'prop', d(-1, 15)),
    mk('p4', 'Cinema', 2400, 'svago', 'M', 'meta', d(-1, 22)),
    mk('q1', 'Affitto', 75000, 'casa', 'L', 'prop', d(-2, 1), { fissa: 'f1' }),
    mk('q2', 'Spesa', 9870, 'spesa', 'M', 'prop', d(-2, 9)),
    { id: 'r1', tipo: 'rimborso', da: 'L', a: 'M', cents: 5000, data: d(-1, 28), note: 'contanti', cr: { chi: 'L', t: t - 86400000 * 10 } },
  ];
  return { S, items };
}

function startDemo() {
  const K = 'cc-anteprima';
  let st; try { st = JSON.parse(ls.get(K)); } catch {}
  if (!st) { const x = demoData(); st = { S: x.S, items: x.items }; }
  const persist = () => ls.set(K, JSON.stringify(st));
  const store = makeStore({
    demo: true, code: 'anteprima', settings: st.S, items: st.items,
    saveSettings(S) { st.S = S; persist(); },
    put(it) { st.items = [...st.items.filter((x) => x.id !== it.id), it]; persist(); store.emit({ items: st.items }); },
    del(id) { st.items = st.items.filter((x) => x.id !== id); persist(); store.emit({ items: st.items }); },
  });
  document.documentElement.dataset.sync = 'demo';
  chiediChi(st.S.nomi).then((io) => { store.me = io; if (boot) boot.remove(); startApp(store); });
}

// ---------- versione vera con Firebase ----------
function startFirebase() {
  const app = initializeApp(firebaseConfig);
  const fs = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  const ref = doc(fs, 'casa', code);
  const col = collection(ref, 'mov');
  let S = null, items = null, store = null, started = false;
  let pendS = false, pendI = false, cacheS = true, cacheI = true;
  const sync = () => { document.documentElement.dataset.sync = pendS || pendI ? 'attesa' : cacheS || cacheI || !navigator.onLine ? 'offline' : 'ok'; };
  addEventListener('online', sync); addEventListener('offline', sync);

  const tryStart = async () => {
    if (started || !S || !items) return;
    started = true;
    const io = await chiediChi(S.nomi || { L: 'Luca', M: 'Michela' });
    store = makeStore({
      code, settings: S, items,
      appLink: baseUrl,
      inviteLink: (chi) => `${baseUrl}#c=${code}&io=${chi}`,
      saveSettings(nS) { setDoc(ref, JSON.parse(JSON.stringify(nS))).catch((e) => console.error(e)); },
      put(it) { const { id, ...d } = it; setDoc(doc(col, id), JSON.parse(JSON.stringify(d))).catch((e) => console.error(e)); },
      del(id) { deleteDoc(doc(col, id)).catch((e) => console.error(e)); },
    });
    store.me = io;
    if (boot) boot.remove();
    startApp(store);
  };

  onSnapshot(ref, { includeMetadataChanges: true }, (s) => {
    pendS = s.metadata.hasPendingWrites; cacheS = s.metadata.fromCache; sync();
    if (!s.exists()) {
      if (s.metadata.fromCache) { say(navigator.onLine ? 'Collegamento alla casa…' : 'La prima volta serve il segnale: riprova appena sei connesso.'); return; }
      // Primo accesso in assoluto: crea la casa con le impostazioni di base.
      setDoc(ref, SETTINGS_BASE()).catch((e) => { console.error(e); say('Non riesco a creare la casa: controlla la connessione.'); });
      return;
    }
    S = { ...SETTINGS_BASE(), ...s.data() };
    if (store) { store.settings = S; store.emit({ settings: S }); }
    tryStart();
  }, (e) => { console.error(e); if (!started) say('Non riesco a leggere i dati: controlla la connessione.'); });

  onSnapshot(col, { includeMetadataChanges: true }, (q) => {
    pendI = q.metadata.hasPendingWrites; cacheI = q.metadata.fromCache; sync();
    items = q.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (store) { store.items = items; store.emit({ items }); }
    tryStart();
  }, (e) => console.error(e));
}

if (code && code.length >= 16) startFirebase();
else if (/github\.io$/.test(location.hostname)) say('Per entrare apri il link che ti è stato mandato su WhatsApp.');
else startDemo();

if ('serviceWorker' in navigator && /github\.io$/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});

// Aggiornamento automatico: quando l'app torna in primo piano controlla se online c'è una versione nuova
// e, se non si sta scrivendo niente, si ricarica da sola.
const mia = document.querySelector('meta[name=app-version]')?.content;
async function controllaAggiornamento() {
  if (!navigator.onLine || !mia || mia.startsWith('__')) return;
  try {
    const r = await fetch(`index.html?c=${Date.now()}`, { cache: 'no-store' });
    const m = (await r.text()).match(/name="app-version" content="([^"]+)"/);
    if (m && m[1] !== mia && !document.querySelector('.sheet-wrap')) location.reload();
  } catch {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') controllaAggiornamento(); });
setInterval(() => { if (document.visibilityState === 'visible') controllaAggiornamento(); }, 15 * 60 * 1000);
