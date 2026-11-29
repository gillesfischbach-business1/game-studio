// Baut das Web-Paket für itch.io: ein Zip mit index.html ganz oben, alles offline (keine CDNs).
// Aufruf: npm run bundle && npm run dist:itch   ->  dist/schueberfouer-2026-itch.zip
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'); const game = join(root, 'app', 'game'); const out = join(root, 'dist', 'schueberfouer-2026-itch.zip');
if (!existsSync(join(game, 'index.html'))) { console.error('app/game fehlt: zuerst "npm run bundle" ausführen'); process.exit(1); }
// Grenzen von itch.io für HTML5-Spiele: höchstens 1000 Dateien, 500 MB entpackt, 200 MB je Datei, Pfade bis 240 Zeichen
let files = 0, bytes = 0, big = 0, long = 0;
(function walk(d, rel) { for (const n of readdirSync(d)) { const p = join(d, n), r = rel ? rel + '/' + n : n; const st = statSync(p); if (st.isDirectory()) walk(p, r); else { files++; bytes += st.size; big = Math.max(big, st.size); long = Math.max(long, r.length); } } })(game, '');
const mb = (n) => (n / 1048576).toFixed(1) + ' MB';
console.log(`itch: ${files} Dateien, ${mb(bytes)} entpackt, größte Datei ${mb(big)}, längster Pfad ${long} Zeichen`);
if (files > 1000 || bytes > 500 * 1048576 || big > 200 * 1048576 || long > 240) { console.error('itch: Paket überschreitet die Grenzen von itch.io'); process.exit(1); }
mkdirSync(dirname(out), { recursive: true }); rmSync(out, { force: true });
execFileSync('zip', ['-q', '-r', '-9', out, '.', '-x', 'BUILD-INFO.json'], { cwd: game, stdio: 'inherit' });
console.log(`itch: ${out} (${mb(statSync(out).size)})`);
