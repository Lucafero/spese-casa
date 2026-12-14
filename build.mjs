import { build } from 'esbuild';
import fs from 'fs';
const out = 'dist';
const version = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'esm', target: ['es2020', 'safari15'], outfile: `${out}/app.js` });
for (const f of fs.readdirSync('public')) {
  const src = `public/${f}`;
  if (/\.(html|js|webmanifest)$/.test(f)) fs.writeFileSync(`${out}/${f}`, fs.readFileSync(src, 'utf8').replaceAll('__VERSION__', version));
  else fs.copyFileSync(src, `${out}/${f}`);
}
fs.writeFileSync(`${out}/.nojekyll`, '');
// Anteprima in un file solo (senza Firebase attivo: parte in modalità anteprima)
if (process.argv.includes('--preview')) {
  const js = fs.readFileSync(`${out}/app.js`, 'utf8').replace(/<\/script/gi, '<\\/script');
  const html = fs.readFileSync(`${out}/index.html`, 'utf8')
    .replace(/<script type="module" src="app\.js[^"]*"><\/script>/, () => `<script type="module">${js}</script>`)
    .replace(/<link rel="(manifest|icon|apple-touch-icon)"[^>]*>\n?/g, '');
  fs.mkdirSync('preview', { recursive: true });
  fs.writeFileSync('preview/index.html', html);
}
console.log(out, version, (fs.statSync(`${out}/app.js`).size / 1024).toFixed(0) + ' KB');
