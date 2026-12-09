/**
 * Élesítés előtti ellenőrzés a buildelt oldalakon (dist/).
 * Hibát ad, ha maradt kitöltendő vagy ellenőrizendő adat, vagy ha olyan állítás került az
 * oldalra, amelyet az ügyfél nem erősített meg (lejárt akció, vitatott évszám, díjmentesség stb.).
 * Futtatás: npm run build && npm run golive-check
 */
import { readdir, readFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const dist = join(root, 'dist');

/** [minta, magyarázat] – a minták a látható szövegre és a forrásra is vonatkoznak. */
const RULES = [
  [/class="todo"|kitöltendő|ellenőrizendő/i, 'kitöltendő vagy ellenőrizendő adat maradt az oldalon'],
  [/2025|15\s*Ft|forint/i, 'lejárt akció vagy ár'],
  [/1995|25\s*\+?\s*év/i, 'nem megerősített alapítási év vagy tapasztalat'],
  [/díjmentes|ingyenes/i, 'díjmentesség ígérete'],
  [/100\s*%\s*magyar/i, '„100% magyar” állítás'],
  [/közös fuvar/i, 'közös fuvar ígérete'],
  [/MOHU|tanúsítv|ISO\s*\d/i, 'nem megerősített engedély, tanúsítvány vagy partner'],
  [/\+36[\s-]?1[\s-]?312|\+36[\s-]?70[\s-]?953|3613121790|36709532817/, 'nem jóváhagyott telefonszám'],
];

async function htmlFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return htmlFiles(path);
      return entry.name.endsWith('.html') ? [path] : [];
    }),
  );
  return nested.flat();
}

let files;
try {
  files = await htmlFiles(dist);
} catch {
  process.stderr.write('Nincs dist/ mappa. Előbb futtassa: npm run build\n');
  process.exit(1);
}

const problems = [];
for (const file of files) {
  const lines = (await readFile(file, 'utf8')).split('\n');
  lines.forEach((line, index) => {
    for (const [pattern, reason] of RULES) {
      const match = line.match(pattern);
      if (match) problems.push(`${relative(root, file)}:${index + 1}  ${reason}: „${match[0]}”`);
    }
  });
}

if (problems.length > 0) {
  process.stderr.write(`Élesítés előtt javítandó (${problems.length}):\n${problems.join('\n')}\n`);
  process.exit(1);
}
process.stdout.write(`Rendben: ${files.length} oldal, nincs kitöltendő adat vagy nem megerősített állítás.\n`);
