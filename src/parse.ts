// Turns the downloaded pages in .cache/ into data/shows.json.
import {mkdir, readdir, readFile, writeFile} from 'node:fs/promises';
import {parseListing, parseShow} from './archive.ts';
import {corrections} from './corrections.ts';

process.on('unhandledRejection', reason => {
  console.error('Unhandled Rejection:', reason);
  process.exit(1);
});

const CACHE = new URL('../.cache/', import.meta.url);
const DATA = new URL('../data/', import.meta.url);

const files = await readdir(CACHE);
const read = (name: string) => readFile(new URL(name, CACHE), 'utf8');

const summaries = new Map<string, string>();
for(const file of files.filter(name => name.startsWith('page-'))) {
  for(const [id, summary] of parseListing(await read(file))) {
    summaries.set(id, summary);
  }
}

const shows = [];
const withoutAudio = [];
for(const file of files.filter(name => name.startsWith('show-'))) {
  const id = file.slice('show-'.length, -'.html'.length);
  const show = parseShow(id, await read(file), summaries.get(id) ?? '');
  if(show) {
    shows.push({...show, ...corrections[id]});
  } else {
    withoutAudio.push(id);
  }
}
shows.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
await mkdir(DATA, {recursive: true});
await writeFile(new URL('shows.json', DATA), JSON.stringify(shows, null, 1) + '\n');
console.log(`Saved ${shows.length} shows. No audio: ${withoutAudio.join(', ')}.`);
