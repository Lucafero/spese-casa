# Conti di Casa

Spese di casa di Luca e Michela. App online: https://lucafero.github.io/spese-casa/

Build: `npm install && node build.mjs`, poi copiare `dist/` in `docs/`.

Test: `npm test`.

Note per le modifiche:
- Il cestino è condiviso: i movimenti eliminati restano in `mov` con il campo `cest`, esclusi da totali e saldi anche nelle versioni vecchie.
- Prima di un ripristino l'app crea una copia automatica nella sottocollezione `snapshotImport` della casa (metadato completo per ultimo, movimenti in pezzi JSON) e ne conserva al massimo cinque. Non cambiare regole Firebase o altre raccolte per questa funzione.
- L'avviso aggiornamento confronta la versione pubblicata e mostra un pulsante; non ricarica da solo mentre si modifica o si importa.
