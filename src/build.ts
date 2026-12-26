// Builds the site in docs/, which GitHub Pages serves.
import {copyFile, mkdir, readFile, writeFile} from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';
import type {Show} from './archive.ts';
import {buildFeed} from './feed.ts';

process.on('unhandledRejection', reason => {
  console.error('Unhandled Rejection:', reason);
  process.exit(1);
});

const SITE_URL = 'https://djscruggs.github.io/prairiehome/';
const WEB = new URL('./web/', import.meta.url);
const DOCS = new URL('../docs/', import.meta.url);

const shows = JSON.parse(await readFile(
  new URL('../data/shows.json', import.meta.url), 'utf8')) as Show[];
const write = (name: string, text: string) =>
  writeFile(new URL(name, DOCS), text);

await mkdir(DOCS, {recursive: true});
await write('.nojekyll', '');
await write('shows.json', JSON.stringify(shows.map(({host, ...show}) => show)));

// Pocket Casts may stop at 1,000 episodes, so each feed stays below that.
const originals = shows.filter(show => !show.rebroadcast);
const rebroadcasts = shows.filter(show => show.rebroadcast);
await write('feed.xml', buildFeed({
  title: 'A Prairie Home Companion archive',
  description: 'Unofficial feed of original broadcasts from prairiehome.org.',
  siteUrl: SITE_URL, fileName: 'feed.xml', shows: originals
}));
await write('rebroadcasts.xml', buildFeed({
  title: 'A Prairie Home Companion archive: rebroadcasts',
  description: 'Unofficial feed of rebroadcasts from prairiehome.org.',
  siteUrl: SITE_URL, fileName: 'rebroadcasts.xml', shows: rebroadcasts
}));

for(const name of ['app', 'search']) {
  const source = await readFile(new URL(`${name}.ts`, WEB), 'utf8');
  await write(`${name}.js`, stripTypeScriptTypes(source)
    .replace(/from '\.\/(\w+)\.ts'/g, 'from \'./$1.js\''));
}
for(const name of [
  'index.html', 'style.css', 'manifest.webmanifest', 'cover.png',
  'icon-180.png', 'icon-512.png'
]) {
  await copyFile(new URL(name, WEB), new URL(name, DOCS));
}
console.log(
  `Built ${originals.length} originals and ${rebroadcasts.length} rebroadcasts.`);
