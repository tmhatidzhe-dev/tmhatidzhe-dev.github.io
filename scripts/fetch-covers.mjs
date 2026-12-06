// Downloads the Open Library covers used in src/data/site.ts into public/covers/,
// so the site serves them itself. Runs before every build. It never fails the build:
// if a cover can't be fetched, the site shows the drawn cover instead.
import { readFileSync, existsSync, mkdirSync, writeFileSync, statSync } from 'node:fs';

const src = readFileSync(new URL('../src/data/site.ts', import.meta.url), 'utf8');
const ids = [...new Set([...src.matchAll(/olCover\((\d+)\)/g)].map((m) => m[1]))];
const isbns = [...new Set([...src.matchAll(/olCoverIsbn\('(\d{10,13})'\)/g)].map((m) => m[1]))];
const dir = new URL('../public/covers/', import.meta.url);
mkdirSync(dir, { recursive: true });

const jobs = [
  ...ids.map((id) => ({ file: `${id}.jpg`, url: `https://covers.openlibrary.org/b/id/${id}-L.jpg?default=false` })),
  ...isbns.map((isbn) => ({ file: `isbn-${isbn}.jpg`, url: `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false` })),
];
for (const { file: name, url } of jobs) {
  const file = new URL(name, dir);
  if (existsSync(file) && statSync(file).size > 2000) continue;
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(30000),
      headers: { 'User-Agent': 'personal-site-build (covers)' },
    });
    const buf = Buffer.from(await res.arrayBuffer());
    if (!res.ok || buf.length < 2000) throw new Error(`HTTP ${res.status}, ${buf.length} bytes`);
    writeFileSync(file, buf);
    console.log(`cover ${name}: saved ${buf.length} bytes`);
  } catch (e) {
    console.warn(`cover ${name}: skipped (${e.message})`);
  }
}
