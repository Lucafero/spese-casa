// Avvio: legge il codice della casa dal link, si collega a Firebase (con copia sul telefono per l'offline) e avvia l'app.
// Senza codice e fuori da GitHub Pages parte l'anteprima, con i dati solo su questo telefono.
import { initializeApp } from 'firebase/app';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, collection, setDoc, deleteDoc, onSnapshot, writeBatch } from 'firebase/firestore';
import { startApp, SETTINGS_BASE, quote } from './app.js';
import { pezziSnapshot, potaSnapshot } from './features.js';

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
  st.snapshots ||= [];
  const persist = () => ls.set(K, JSON.stringify(st));
  const store = makeStore({
    demo: true, code: 'anteprima', settings: st.S, items: st.items, snapshots: st.snapshots,
    status: { stato: 'demo', ultimoSync: null, errore: '' },
    saveSettings(S) { st.S = S; persist(); },
    put(it) { st.items = [...st.items.filter((x) => x.id !== it.id), it]; persist(); store.emit({ items: st.items }); },
    del(id) { st.items = st.items.filter((x) => x.id !== id); persist(); store.emit({ items: st.items }); },
    async createSnapshot(snap) {
      const { conserva } = potaSnapshot([snap, ...st.snapshots], 5);
      st.snapshots = conserva;
      persist();
      store.snapshots = st.snapshots;
      store.emit({ snapshots: st.snapshots });
    },
    async applyImport({ settings, items: daMettere, deleteIds }) {
      if (settings) st.S = { ...SETTINGS_BASE(), ...settings };
      const map = new Map(st.items.map((i) => [i.id, i]));
      for (const id of deleteIds || []) map.delete(id);
      for (const it of daMettere || []) map.set(it.id, it);
      st.items = [...map.values()];
      persist();
      store.settings = st.S; store.items = st.items;
      store.emit({ settings: st.S, items: st.items });
    },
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
  const snapCol = collection(ref, 'snapshotImport');
  let S = null, items = null, snapshots = [], store = null, started = false;
  let pendS = false, pendI = false, pendSnap = false;
  let cacheS = true, cacheI = true, cacheSnap = true;
  let ultimoSync = null, erroreSync = '';
  let status = { stato: 'offline', ultimoSync, errore: '' };

  const sync = () => {
    const pend = pendS || pendI || pendSnap;
    const cache = cacheS || cacheI || cacheSnap;
    if (!pend && !cache && navigator.onLine) ultimoSync = Date.now();
    status = {
      stato: erroreSync ? 'errore' : pend ? 'attesa' : cache || !navigator.onLine ? 'offline' : 'ok',
      ultimoSync,
      errore: erroreSync,
    };
    document.documentElement.dataset.sync = status.stato === 'ok' ? 'ok' : status.stato === 'attesa' ? 'attesa' : 'offline';
    if (store) { store.status = status; store.emit({ status }); }
  };
  const erroreScrittura = (e) => {
    console.error(e);
    erroreSync = 'controlla la connessione';
    sync();
  };
  addEventListener('online', sync);
  addEventListener('offline', sync);

  const batches = async (operazioni) => {
    for (let i = 0; i < operazioni.length; i += 450) {
      const batch = writeBatch(fs);
      for (const op of operazioni.slice(i, i + 450)) op(batch);
      await batch.commit();
    }
  };

  const tryStart = async () => {
    if (started || !S || !items) return;
    started = true;
    const io = await chiediChi(S.nomi || { L: 'Luca', M: 'Michela' });
    store = makeStore({
      code, settings: S, items, snapshots, status,
      appLink: baseUrl,
      inviteLink: (chi) => `${baseUrl}#c=${code}&io=${chi}`,
      saveSettings(nS) { setDoc(ref, JSON.parse(JSON.stringify(nS))).catch(erroreScrittura); },
      put(it) { const { id, ...d } = it; setDoc(doc(col, id), JSON.parse(JSON.stringify(d))).catch(erroreScrittura); },
      del(id) { deleteDoc(doc(col, id)).catch(erroreScrittura); },
      async createSnapshot(snap) {
        const pezzi = pezziSnapshot(snap);
        const ops = pezzi.map((testo, i) => (batch) => batch.set(doc(snapCol, `${snap.id}__p${i}`), {
          kind: 'chunk', snapshotId: snap.id, index: i, itemsJson: testo,
        }));
        await batches(ops);
        // Il metadato completo arriva per ultimo: uno snapshot interrotto
        // non viene elencato né ripristinato.
        await setDoc(doc(snapCol, snap.id), {
          kind: 'meta', complete: true, createdAt: snap.createdAt, createdBy: snap.createdBy,
          reason: snap.reason, itemCount: snap.itemCount, chunks: pezzi.length,
          settingsJson: JSON.stringify(snap.settings),
        });
        const tuttiSnap = [snap, ...snapshots.filter((x) => x.id !== snap.id)];
        const { elimina } = potaSnapshot(tuttiSnap, 5);
        if (elimina.length) {
          try {
            const opsElimina = [];
            for (const vecchio of elimina) {
              opsElimina.push((batch) => batch.delete(doc(snapCol, vecchio.id)));
              for (let i = 0; i < (vecchio.chunks || 0); i++) {
                opsElimina.push((batch) => batch.delete(doc(snapCol, `${vecchio.id}__p${i}`)));
              }
            }
            await batches(opsElimina);
          } catch (e) {
            // La copia nuova è riuscita: la potatura si riproverà al prossimo snapshot.
            console.error(e);
          }
        }
      },
      async applyImport({ settings, items: daMettere, deleteIds }) {
        const ops = [];
        if (settings) ops.push((batch) => batch.set(ref, JSON.parse(JSON.stringify({ ...SETTINGS_BASE(), ...settings }))));
        for (const id of deleteIds || []) ops.push((batch) => batch.delete(doc(col, id)));
        for (const it of daMettere || []) {
          const { id, ...d } = it;
          ops.push((batch) => batch.set(doc(col, id), JSON.parse(JSON.stringify(d))));
        }
        await batches(ops);
      },
    });
    store.me = io;
    sync();
    if (boot) boot.remove();
    startApp(store);
  };

  onSnapshot(ref, { includeMetadataChanges: true }, (s) => {
    pendS = s.metadata.hasPendingWrites; cacheS = s.metadata.fromCache;
    if (!s.metadata.fromCache) erroreSync = '';
    sync();
    if (!s.exists()) {
      if (s.metadata.fromCache) { say(navigator.onLine ? 'Collegamento alla casa…' : 'La prima volta serve il segnale: riprova appena sei connesso.'); return; }
      // Primo accesso in assoluto: crea la casa con le impostazioni di base.
      setDoc(ref, SETTINGS_BASE()).catch((e) => { erroreScrittura(e); say('Non riesco a creare la casa: controlla la connessione.'); });
      return;
    }
    S = { ...SETTINGS_BASE(), ...s.data() };
    if (store) { store.settings = S; store.emit({ settings: S }); }
    tryStart();
  }, (e) => { erroreScrittura(e); if (!started) say('Non riesco a leggere i dati: controlla la connessione.'); });

  onSnapshot(col, { includeMetadataChanges: true }, (q) => {
    pendI = q.metadata.hasPendingWrites; cacheI = q.metadata.fromCache;
    if (!q.metadata.fromCache) erroreSync = '';
    sync();
    items = q.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (store) { store.items = items; store.emit({ items }); }
    tryStart();
  }, erroreScrittura);

  onSnapshot(snapCol, { includeMetadataChanges: true }, (q) => {
    pendSnap = q.metadata.hasPendingWrites; cacheSnap = q.metadata.fromCache;
    if (!q.metadata.fromCache) erroreSync = '';
    sync();
    const docs = q.docs.map((d) => ({ id: d.id, ...d.data() }));
    const pezzi = new Map();
    for (const d of docs) {
      if (d.kind !== 'chunk') continue;
      if (!pezzi.has(d.snapshotId)) pezzi.set(d.snapshotId, []);
      pezzi.get(d.snapshotId)[d.index] = d.itemsJson;
    }
    snapshots = docs
      .filter((d) => d.kind === 'meta' && d.complete)
      .map((d) => {
        try {
          const parti = pezzi.get(d.id) || [];
          if (parti.length !== d.chunks || parti.some((x) => typeof x !== 'string')) return null;
          return {
            id: d.id, createdAt: d.createdAt, createdBy: d.createdBy, reason: d.reason,
            itemCount: d.itemCount, chunks: d.chunks,
            settings: JSON.parse(d.settingsJson || '{}'),
            items: JSON.parse(parti.join('')),
          };
        } catch { return null; }
      })
      .filter(Boolean)
      .sort((a, b) => b.createdAt - a.createdAt);
    if (store) { store.snapshots = snapshots; store.emit({ snapshots }); }
  }, erroreScrittura);
}

if (code && code.length >= 16) startFirebase();
else if (/github\.io$/.test(location.hostname)) say('Per entrare apri il link che ti è stato mandato su WhatsApp.');
else startDemo();

let swRegistration = null;
if ('serviceWorker' in navigator && /github\.io$/.test(location.hostname)) {
  navigator.serviceWorker.register('sw.js').then((reg) => { swRegistration = reg; }).catch(() => {});
}

// Avviso aggiornamento: controlla all'apertura, al ritorno in primo piano e
// ogni 30 minuti. Non ricarica da solo mentre Luca o Michela stanno scrivendo.
const mia = document.querySelector('meta[name=app-version]')?.content;
let updateBtn = null;
let aggiornando = false;
function mostraAggiornamento() {
  if (updateBtn) { updateBtn.hidden = false; return; }
  updateBtn = document.createElement('button');
  updateBtn.type = 'button';
  updateBtn.className = 'update-btn';
  updateBtn.textContent = '🔄 Nuova versione disponibile · tocca per aggiornare';
  updateBtn.addEventListener('click', async () => {
    if (aggiornando) return;
    aggiornando = true;
    updateBtn.disabled = true;
    updateBtn.textContent = 'Aggiornamento in corso…';
    try {
      const reg = swRegistration || await navigator.serviceWorker?.getRegistration();
      if (reg?.waiting) {
        const ricarica = () => location.reload();
        navigator.serviceWorker.addEventListener('controllerchange', ricarica, { once: true });
        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        setTimeout(ricarica, 2500);
        return;
      }
    } catch {}
    location.reload();
  });
  document.body.appendChild(updateBtn);
}
async function controllaAggiornamento() {
  if (!navigator.onLine || !mia || mia.startsWith('__')) return;
  try {
    swRegistration?.update().catch(() => {});
    const r = await fetch(`index.html?c=${Date.now()}`, { cache: 'no-store' });
    const m = (await r.text()).match(/name="app-version" content="([^"]+)"/);
    if (m && m[1] !== mia) mostraAggiornamento();
  } catch {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') controllaAggiornamento(); });
addEventListener('focus', controllaAggiornamento);
addEventListener('pageshow', controllaAggiornamento);
setInterval(() => { if (document.visibilityState === 'visible') controllaAggiornamento(); }, 30 * 60 * 1000);
controllaAggiornamento();
