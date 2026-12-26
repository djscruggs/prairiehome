// Downloads the archive to .cache/. Skips files it already has, so it can resume.
import {mkdir, readFile, writeFile} from 'node:fs/promises';

process.on('unhandledRejection', reason => {
  console.error('Unhandled Rejection:', reason);
  process.exit(1);
});

const BASE = 'https://www.prairiehome.org';
const CACHE = new URL('../.cache/', import.meta.url);
const LAST_PAGE = 114;
const WORKERS = 4;

async function getPage(path: string, name: string): Promise<string> {
  const file = new URL(name, CACHE);
  try {
    return await readFile(file, 'utf8');
  } catch(error) {
    if((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      throw error;
    }
  }
  for(let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(`${BASE}/${path}`, {
        signal: AbortSignal.timeout(30_000)
      });
      if(!response.ok) {
        throw new Error(`${path} returned ${response.status}.`);
      }
      const html = await response.text();
      await writeFile(file, html);
      return html;
    } catch(error) {
      if(attempt === 3) {
        throw error;
      }
      await new Promise(resolve => setTimeout(resolve, attempt * 2000));
    }
  }
}

async function runAll<T>(
  items: T[], task: (item: T) => Promise<void>
): Promise<unknown[]> {
  const queue = [...items];
  const failures: unknown[] = [];
  await Promise.all(Array.from({length: WORKERS}, async () => {
    for(let item = queue.shift(); item !== undefined; item = queue.shift()) {
      try {
        await task(item);
      } catch(error) {
        failures.push(error);
      }
    }
  }));
  return failures;
}

await mkdir(CACHE, {recursive: true});
const ids = new Set<string>();
const pages = Array.from({length: LAST_PAGE}, (_, i) => i + 1);
const pageFailures = await runAll(pages, async page => {
  const path = page === 1 ? 'index.html' : `shows/page/${page}.html`;
  const html = await getPage(path, `page-${page}.html`);
  for(const [, id] of html.matchAll(/href="(?:\.\.\/|shows\/)(\d+)\.html"/g)) {
    ids.add(id!);
  }
});
console.log(`Found ${ids.size} shows.`);
const showFailures = await runAll([...ids], async id => {
  await getPage(`shows/${id}.html`, `show-${id}.html`);
});
const failures = [...pageFailures, ...showFailures];
console.log(`Done. Failed: ${failures.length}.`);
for(const failure of failures) {
  console.error(failure);
}
process.exitCode = failures.length > 0 ? 1 : 0;
