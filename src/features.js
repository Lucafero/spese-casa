// Logica pura di Conti di Casa: nessuna lettura/scrittura Firebase qui.

export const normalizzaTesto = (s) => String(s || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ')
  .trim()
  .replace(/\s+/g, ' ');

const parole = (s) => new Set(normalizzaTesto(s).split(' ').filter(Boolean));

export function descrizioniSimili(a, b) {
  const na = normalizzaTesto(a), nb = normalizzaTesto(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length >= 5 && nb.length >= 5 && (na.includes(nb) || nb.includes(na))) return true;
  const pa = parole(na), pb = parole(nb);
  if (!pa.size || !pb.size) return false;
  let comuni = 0;
  for (const p of pa) if (pb.has(p)) comuni++;
  return comuni / Math.max(pa.size, pb.size) >= 0.6;
}

const giorniTra = (a, b) => {
  const da = Date.parse(`${a}T12:00:00Z`), db = Date.parse(`${b}T12:00:00Z`);
  if (!Number.isFinite(da) || !Number.isFinite(db)) return Infinity;
  return Math.abs(Math.round((da - db) / 86400000));
};

/**
 * Cerca una spesa attiva molto simile a quella che si sta salvando.
 * Non segnala la spesa stessa, quelle nel cestino o i pareggi.
 * Una spesa fissa dello stesso mese viene segnalata anche se la data
 * dista qualche giorno; altrimenti servono stesso importo, descrizione
 * simile (o stessa categoria senza descrizione) e data vicina.
 */
export function trovaPossibiliDoppie(candidate, items, { escludiId = null } = {}) {
  if (!candidate || candidate.tipo === 'rimborso' || !candidate.cents) return [];
  const out = [];
  for (const it of items || []) {
    if (!it || it.id === escludiId || it.id === candidate.id || it.cest || it.tipo === 'rimborso') continue;
    if (it.cents !== candidate.cents) continue;
    const giorni = giorniTra(candidate.data, it.data);
    const stessaFissa = !!candidate.fissa && candidate.fissa === it.fissa
      && String(candidate.data || '').slice(0, 7) === String(it.data || '').slice(0, 7);
    const descSimile = descrizioniSimili(candidate.desc, it.desc);
    const senzaDesc = !normalizzaTesto(candidate.desc) && !normalizzaTesto(it.desc)
      && candidate.cat === it.cat && giorni <= 1;
    if (!stessaFissa && !(giorni <= 3 && (descSimile || senzaDesc))) continue;
    let punti = 0;
    if (stessaFissa) punti += 60;
    if (descSimile) punti += normalizzaTesto(candidate.desc) === normalizzaTesto(it.desc) ? 50 : 35;
    if (candidate.cat === it.cat) punti += 10;
    if (candidate.pagato === it.pagato) punti += 10;
    if (candidate.modo === it.modo && candidate.pctL === it.pctL) punti += 5;
    punti += Math.max(0, 10 - giorni * 3);
    out.push({ item: it, giorni, stessaFissa, punti });
  }
  return out.sort((a, b) => b.punti - a.punti || a.giorni - b.giorni);
}

export function preparaRipetizione(it, oggi) {
  if (!it || it.tipo === 'rimborso') return null;
  return {
    desc: it.desc || '', cents: it.cents || 0, cat: it.cat, pagato: it.pagato,
    modo: it.modo || 'prop', pers: it.modo === 'pers' ? (it.pctL ?? 50) : undefined,
    pctL: it.pctL, data: oggi, note: '',
  };
}

export function mesiCollassati(gruppi, { meseCorrente, ricercaAttiva = false, scelte = {} } = {}) {
  const mesi = Object.keys(gruppi || {}).sort().reverse();
  const recente = mesi.includes(meseCorrente) ? meseCorrente : mesi[0];
  return mesi.map((mese) => {
    const arr = gruppi[mese] || [];
    const totale = arr.filter((i) => i.tipo !== 'rimborso').reduce((a, i) => a + (i.cents || 0), 0);
    const aperto = ricercaAttiva || (mese in scelte ? !!scelte[mese] : mese === recente);
    return { mese, items: arr, totale, aperto };
  });
}

const stabile = (v) => {
  if (Array.isArray(v)) return `[${v.map(stabile).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stabile(v[k])}`).join(',')}}`;
  }
  return JSON.stringify(v);
};
export const uguali = (a, b) => stabile(a) === stabile(b);
const clone = (v) => JSON.parse(JSON.stringify(v));
const tempoItem = (it) => Math.max(it?.md?.t || 0, it?.cest?.t || 0, it?.cr?.t || 0);

function itemValido(it) {
  if (!it || typeof it !== 'object' || typeof it.id !== 'string' || !it.id
    || typeof it.data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(it.data)
    || !Number.isFinite(it.cents)) return false;
  if (it.tipo === 'rimborso') return ['L', 'M'].includes(it.da) && ['L', 'M'].includes(it.a);
  return it.tipo === 'spesa' && ['L', 'M'].includes(it.pagato)
    && Number.isFinite(it.quote?.L) && Number.isFinite(it.quote?.M);
}

export function impostazioniValide(S) {
  return !!S && typeof S === 'object'
    && S.nomi && typeof S.nomi === 'object'
    && S.div && typeof S.div === 'object'
    && Array.isArray(S.categorie) && Array.isArray(S.fisse);
}

export function differenzeImpostazioni(attuali, nuove) {
  if (!nuove || typeof nuove !== 'object') return [];
  const out = [];
  const nomiA = attuali?.nomi || {}, nomiN = nuove.nomi || {};
  if (nomiA.L !== nomiN.L || nomiA.M !== nomiN.M) out.push(`Nomi: ${nomiA.L || '—'} / ${nomiA.M || '—'} → ${nomiN.L || '—'} / ${nomiN.M || '—'}`);
  if (!uguali(attuali?.div, nuove.div)) out.push('Divisione delle spese e stipendi/percentuale');
  if (attuali?.predef !== nuove.predef) out.push('Divisione proposta nelle spese nuove');
  const catA = (Array.isArray(attuali?.categorie) ? attuali.categorie : []).map((c) => `${c.e || ''} ${c.nome || ''}`.trim());
  const catN = (Array.isArray(nuove.categorie) ? nuove.categorie : []).map((c) => `${c.e || ''} ${c.nome || ''}`.trim());
  if (!uguali(catA, catN)) out.push(`Categorie: ${catA.length} attuali → ${catN.length} nel file`);
  const fisA = (Array.isArray(attuali?.fisse) ? attuali.fisse : []).map((f) => f.desc || '');
  const fisN = (Array.isArray(nuove.fisse) ? nuove.fisse : []).map((f) => f.desc || '');
  if (!uguali(fisA, fisN)) out.push(`Spese fisse: ${fisA.length} attuali → ${fisN.length} nel file`);
  return out;
}

/**
 * Piano di importazione backup (unione, nessuna cancellazione) o di
 * ripristino snapshot esatto (esatto=true: rimuove anche ciò che nello
 * snapshot non c'è). L'anteprima non modifica nulla.
 */
export function pianoImportazione({ settingsAttuali, itemsAttuali, settingsFile, itemsFile, esatto = false }) {
  const attuali = new Map((itemsAttuali || []).filter((i) => i?.id).map((i) => [i.id, i]));
  const conteggiFile = new Map();
  for (const it of itemsFile || []) if (it?.id) conteggiFile.set(it.id, (conteggiFile.get(it.id) || 0) + 1);

  const nuovi = [], aggiornati = [], invariati = [], conflitti = [];
  const visti = new Set();
  for (const raw of itemsFile || []) {
    if (!itemValido(raw)) {
      conflitti.push({ item: raw || {}, motivo: 'movimento incompleto o non valido nel file' });
      continue;
    }
    const it = clone(raw);
    if (conteggiFile.get(it.id) > 1) {
      if (!visti.has(it.id)) conflitti.push({ item: it, motivo: 'stesso codice ripetuto più volte nel file' });
      visti.add(it.id);
      continue;
    }
    visti.add(it.id);
    const cur = attuali.get(it.id);
    if (!cur) { nuovi.push(it); continue; }
    if (uguali(cur, it)) { invariati.push(it); continue; }
    if (esatto || tempoItem(it) > tempoItem(cur)) aggiornati.push(it);
    else conflitti.push({ item: it, attuale: cur, motivo: 'diverso da quello attuale, ma non più recente' });
  }
  const idsFile = new Set((itemsFile || []).map((i) => i?.id).filter(Boolean));
  const assenti = [...attuali.values()].filter((i) => !idsFile.has(i.id));
  const daRimuovere = esatto ? assenti : [];
  const settingsOk = impostazioniValide(settingsFile);
  const diffSettings = settingsFile && !settingsOk
    ? ['Impostazioni nel file incomplete o non valide: non verranno applicate']
    : differenzeImpostazioni(settingsAttuali, settingsFile);
  return {
    nuovi, aggiornati, invariati, conflitti, daRimuovere,
    restano: esatto ? [] : assenti,
    diffSettings,
    settingsFile: settingsOk ? clone(settingsFile) : null,
    esatto,
    conteggi: {
      nuovi: nuovi.length, aggiornati: aggiornati.length, invariati: invariati.length,
      conflitti: conflitti.length, daRimuovere: daRimuovere.length, restano: esatto ? 0 : assenti.length,
    },
  };
}

export function applicazionePiano(piano, { applicaSettings = true, applicaConflitti = false } = {}) {
  const conflittiValidi = applicaConflitti
    ? piano.conflitti.map((c) => c.item).filter(itemValido)
    : [];
  const perId = new Map();
  for (const it of [...piano.nuovi, ...piano.aggiornati, ...conflittiValidi]) {
    if (!perId.has(it.id)) perId.set(it.id, clone(it));
  }
  return {
    settings: applicaSettings && piano.settingsFile ? clone(piano.settingsFile) : null,
    items: [...perId.values()],
    deleteIds: piano.daRimuovere.map((i) => i.id),
  };
}

export function snapshotDaStato({ id, settings, items, chi, t, motivo }) {
  return {
    id, createdAt: t, createdBy: chi, reason: motivo || 'Prima di un ripristino',
    settings: clone(settings), items: clone(items || []), itemCount: (items || []).length,
  };
}

export function potaSnapshot(snapshots, max = 5) {
  const ordinati = [...(snapshots || [])].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return { conserva: ordinati.slice(0, max), elimina: ordinati.slice(max) };
}

export function pezziSnapshot(snapshot, maxChars = 350000) {
  const testo = JSON.stringify(snapshot.items || []);
  const pezzi = [];
  for (let i = 0; i < testo.length; i += maxChars) pezzi.push(testo.slice(i, i + maxChars));
  return pezzi.length ? pezzi : ['[]'];
}
