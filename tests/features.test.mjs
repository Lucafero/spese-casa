import test from 'node:test';
import assert from 'node:assert/strict';
import {
  trovaPossibiliDoppie, preparaRipetizione, mesiCollassati,
  pianoImportazione, applicazionePiano, snapshotDaStato, potaSnapshot, pezziSnapshot,
} from '../src/features.js';

const spesa = (id, extra = {}) => ({
  id, tipo: 'spesa', desc: 'Esselunga', cents: 8640, cat: 'spesa', pagato: 'M',
  modo: 'prop', pctL: 60, quote: { L: 5184, M: 3456 }, data: '2026-12-29',
  note: '', cr: { chi: 'M', t: 1000 }, ...extra,
});
const settings = {
  nomi: { L: 'Luca', M: 'Michela' }, div: { modo: 'stipendi', stipendi: { L: 1500, M: 1000 }, pctL: 60 },
  predef: 'prop', categorie: [{ id: 'spesa', nome: 'Spesa', e: '🛒' }], fisse: [],
};

test('doppia: stesso importo, descrizione normalizzata e data vicina; non se stessa/cestino', () => {
  const esistente = spesa('a', { desc: 'Caffè  Esselunga!' });
  const candidate = spesa('nuova', { desc: 'caffe esselunga', data: '2026-12-30', pagato: 'L' });
  assert.equal(trovaPossibiliDoppie(candidate, [esistente])[0].item.id, 'a');
  assert.equal(trovaPossibiliDoppie(candidate, [{ ...esistente, cest: { chi: 'L', t: 2 } }]).length, 0);
  assert.equal(trovaPossibiliDoppie(esistente, [esistente], { escludiId: 'a' }).length, 0);
  assert.equal(trovaPossibiliDoppie({ ...candidate, data: '2027-01-29' }, [esistente]).length, 0);
});

test('doppia: spesa fissa dello stesso mese anche a giorni di distanza', () => {
  const a = spesa('a', { desc: 'Affitto', cents: 75000, cat: 'casa', data: '2026-12-01', fissa: 'f1' });
  const b = spesa('b', { desc: 'Affitto', cents: 75000, cat: 'casa', data: '2026-12-20', fissa: 'f1' });
  assert.equal(trovaPossibiliDoppie(b, [a])[0].stessaFissa, true);
});

test('ripeti: copia campi, data oggi, nessun id salvato', () => {
  const r = preparaRipetizione(spesa('a', { modo: 'pers', pctL: 70, note: 'vecchia' }), '2026-12-29');
  assert.equal(r.id, undefined);
  assert.equal(r.data, '2026-12-29');
  assert.equal(r.cents, 8640);
  assert.equal(r.pers, 70);
  assert.equal(r.note, '');
});

test('mesi collassati: corrente aperto, vecchi chiusi, totali e ricerca', () => {
  const gruppi = {
    '2026-12': [spesa('a'), { id: 'r', tipo: 'rimborso', cents: 1000, data: '2026-12-02' }],
    '2026-11': [spesa('b', { data: '2026-11-02', cents: 1000 })],
    '2026-10': [spesa('c', { data: '2026-10-02', cents: 2000 })],
  };
  const m = mesiCollassati(gruppi, { meseCorrente: '2026-12' });
  assert.deepEqual(m.map((x) => [x.mese, x.aperto, x.totale]), [
    ['2026-12', true, 8640], ['2026-11', false, 1000], ['2026-10', false, 2000],
  ]);
  assert.equal(mesiCollassati(gruppi, { meseCorrente: '2026-12', scelte: { '2026-11': true } })[1].aperto, true);
  assert.equal(mesiCollassati(gruppi, { meseCorrente: '2026-12', ricercaAttiva: true })[2].aperto, true);
});

test('importazione: nuovi aggiornati invariati conflitti, anteprima senza modifiche', () => {
  const attuali = [
    spesa('same'),
    spesa('upd', { desc: 'Prima', md: { chi: 'L', t: 1000 } }),
    spesa('conf', { desc: 'Attuale', md: { chi: 'L', t: 5000 } }),
    spesa('resta', { desc: 'Solo attuale' }),
  ];
  const prima = JSON.stringify(attuali);
  const file = [
    spesa('same'),
    spesa('upd', { desc: 'Dopo', md: { chi: 'M', t: 2000 } }),
    spesa('conf', { desc: 'Vecchia copia', md: { chi: 'M', t: 2000 } }),
    spesa('new', { desc: 'Nuova' }),
    spesa('dup', { desc: 'Uno' }), spesa('dup', { desc: 'Due' }),
    { id: 'bad', tipo: 'spesa' },
  ];
  const piano = pianoImportazione({
    settingsAttuali: settings, itemsAttuali: attuali,
    settingsFile: { ...settings, predef: 'meta' }, itemsFile: file,
  });
  assert.deepEqual(piano.conteggi, { nuovi: 1, aggiornati: 1, invariati: 1, conflitti: 3, daRimuovere: 0, restano: 1 });
  assert.equal(JSON.stringify(attuali), prima);
  assert.match(piano.diffSettings.join(' '), /Divisione proposta/);
  const app = applicazionePiano(piano, { applicaSettings: false });
  assert.deepEqual(app.items.map((i) => i.id).sort(), ['new', 'upd']);
  assert.equal(app.settings, null);
  const conConflitti = applicazionePiano(piano, { applicaConflitti: true });
  assert.ok(conConflitti.items.some((i) => i.id === 'conf'));
  assert.ok(!conConflitti.items.some((i) => i.id === 'bad'));
  assert.equal(conConflitti.items.filter((i) => i.id === 'dup').length, 1);
});

test('snapshot esatto: piano rimuove successivi e snapshot conserva stato', () => {
  const snap = snapshotDaStato({
    id: 's1', settings, items: [spesa('a')], chi: 'L', t: 123, motivo: 'test',
  });
  assert.equal(snap.itemCount, 1);
  const piano = pianoImportazione({
    settingsAttuali: settings, itemsAttuali: [spesa('a'), spesa('dopo')],
    settingsFile: snap.settings, itemsFile: snap.items, esatto: true,
  });
  assert.deepEqual(piano.daRimuovere.map((i) => i.id), ['dopo']);
  assert.equal(piano.conteggi.invariati, 1);
});

test('potatura snapshot e pezzi ricomponibili', () => {
  const snaps = Array.from({ length: 7 }, (_, i) => ({ id: `s${i}`, createdAt: i }));
  const p = potaSnapshot(snaps, 5);
  assert.deepEqual(p.conserva.map((s) => s.id), ['s6', 's5', 's4', 's3', 's2']);
  assert.deepEqual(p.elimina.map((s) => s.id), ['s1', 's0']);
  const snap = snapshotDaStato({ id: 'x', settings, items: [spesa('a'), spesa('b')], chi: 'L', t: 1 });
  assert.deepEqual(JSON.parse(pezziSnapshot(snap, 40).join('')), snap.items);
});

test('impostazioni malformate nel backup non vengono applicate', () => {
  const piano = pianoImportazione({
    settingsAttuali: settings, itemsAttuali: [],
    settingsFile: { nomi: 'rotto' }, itemsFile: [spesa('a')],
  });
  assert.equal(piano.settingsFile, null);
  assert.match(piano.diffSettings.join(' '), /non verranno applicate/);
});
