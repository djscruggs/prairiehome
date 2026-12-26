import {indexShows, searchShows} from './search.ts';
import type {IndexedShow, SearchResult, SearchShow} from './search.ts';

const PAGE_SIZE = 40;
const LAST_SHOW = 'last-show';

const get = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if(!element) {
    throw new Error(`Missing element: ${id}`);
  }
  return element as T;
};
const form = get<HTMLFormElement>('search');
const query = get<HTMLInputElement>('query');
const year = get<HTMLSelectElement>('year');
const hideRebroadcasts = get<HTMLInputElement>('hide-rebroadcasts');
const status = get('status');
const list = get('results');
const more = get<HTMLButtonElement>('more');
const player = get('player');
const audio = get<HTMLAudioElement>('audio');

let index: IndexedShow[] = [];
let results: SearchResult[] = [];
let shown = 0;
let current: SearchShow | null = null;

function el(tag: string, text = '', className = ''): HTMLElement {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
}

const formatDate = (date: string): string =>
  new Date(date).toLocaleDateString('en-US', {
    month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC'
  });
const showName = (show: SearchShow): string =>
  show.guests || show.heading || 'A Prairie Home Companion';
const positionKey = (show: SearchShow): string => `position-${show.id}`;

function load(show: SearchShow): void {
  current = show;
  audio.src = show.audioUrl;
  const position = Number(localStorage.getItem(positionKey(show)) ?? 0);
  if(position > 0) {
    audio.addEventListener('loadedmetadata', () => {
      audio.currentTime = position;
    }, {once: true});
  }
  get('now-playing').textContent = `${formatDate(show.date)}: ${showName(show)}`;
  player.hidden = false;
  localStorage.setItem(LAST_SHOW, show.id);
  if('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: showName(show), artist: formatDate(show.date),
      album: 'A Prairie Home Companion',
      artwork: [{src: 'icon-512.png', sizes: '512x512', type: 'image/png'}]
    });
  }
}

function play(show: SearchShow): void {
  if(current?.id !== show.id) {
    load(show);
  }
  audio.play().catch((error: unknown) => {
    // Loading another show interrupts playback. That is not a failure.
    if(!(error instanceof DOMException && error.name === 'AbortError')) {
      status.textContent = 'This recording did not play. Try again.';
    }
  });
}

function renderDetails(show: SearchShow): HTMLElement {
  const details = el('details');
  details.append(el('summary', 'Details'), el('p', show.summary));
  if(show.segments.length > 0) {
    const segments = el('ul');
    segments.append(...show.segments.map(segment => el('li', segment)));
    details.append(segments);
  }
  const link = el('a', 'Show page') as HTMLAnchorElement;
  link.href = `https://www.prairiehome.org/shows/${show.id}.html`;
  details.append(link);
  return details;
}

function renderResult({show, context}: SearchResult): HTMLElement {
  const button = el('button', '▶\ufe0e', 'play');
  button.setAttribute(
    'aria-label', `Play ${formatDate(show.date)}, ${showName(show)}`);
  button.addEventListener('click', () => play(show));

  const body = el('div');
  body.append(el('p', [
    formatDate(show.date), show.venue, show.rebroadcast ? 'Rebroadcast' : ''
  ].filter(Boolean).join(' · '), 'meta'), el('h2', showName(show)));
  if(show.guests && show.heading) {
    body.append(el('p', show.heading, 'meta'));
  }
  if(context && context !== show.summary) {
    body.append(el('p', context, 'context'));
  } else if(context) {
    body.append(el('p', 'Mentioned in the show description', 'context'));
  }
  body.append(renderDetails(show));

  const item = el('li');
  item.append(button, body);
  return item;
}

function renderMore(): void {
  const next = results.slice(shown, shown + PAGE_SIZE);
  list.append(...next.map(renderResult));
  shown += next.length;
  more.hidden = shown >= results.length;
}

function search(): void {
  results = searchShows(index, {
    query: query.value, year: year.value,
    hideRebroadcasts: hideRebroadcasts.checked
  });
  const count = results.length;
  status.textContent = count === 0 ?
    'No shows match. Check the spelling, or try a last name.' :
    `${count.toLocaleString('en-US')} ${count === 1 ? 'show' : 'shows'}`;
  list.replaceChildren();
  shown = 0;
  renderMore();

  const url = new URL(location.href);
  if(query.value) {
    url.searchParams.set('q', query.value);
  } else {
    url.searchParams.delete('q');
  }
  history.replaceState(null, '', url);
}

function skip(seconds: number): void {
  audio.currentTime = Math.max(0, audio.currentTime + seconds);
}

let timer: ReturnType<typeof setTimeout> | undefined;
query.addEventListener('input', () => {
  clearTimeout(timer);
  timer = setTimeout(search, 120);
});
year.addEventListener('change', search);
hideRebroadcasts.addEventListener('change', search);
more.addEventListener('click', renderMore);
form.addEventListener('submit', event => {
  event.preventDefault();
  query.blur();
});

let savedAt = 0;
audio.addEventListener('timeupdate', () => {
  if(current && Math.abs(audio.currentTime - savedAt) >= 5) {
    savedAt = audio.currentTime;
    localStorage.setItem(positionKey(current), String(Math.floor(savedAt)));
  }
});
audio.addEventListener('ended', () => {
  if(current) {
    localStorage.removeItem(positionKey(current));
  }
});
get('back').addEventListener('click', () => skip(-15));
get('forward').addEventListener('click', () => skip(30));
if('mediaSession' in navigator) {
  navigator.mediaSession.setActionHandler('seekbackward', () => skip(-15));
  navigator.mediaSession.setActionHandler('seekforward', () => skip(30));
}

for(const button of document.querySelectorAll<HTMLButtonElement>('[data-feed]')) {
  const label = button.textContent;
  button.addEventListener('click', async () => {
    const address = new URL(button.dataset.feed ?? '', location.href).href
      .replace(/\?.*$/, '');
    try {
      await navigator.clipboard.writeText(address);
      button.textContent = 'Copied';
      setTimeout(() => { button.textContent = label; }, 2000);
    } catch {
      button.textContent = address;
    }
  });
}

try {
  const response = await fetch('shows.json');
  if(!response.ok) {
    throw new Error(`shows.json returned ${response.status}.`);
  }
  const shows = await response.json() as SearchShow[];
  index = indexShows(shows);
  const years = [...new Set(index.map(({show}) => show.date.slice(0, 4)))];
  year.append(...years.map(value => new Option(value, value)));
  query.value = new URLSearchParams(location.search).get('q') ?? '';
  search();
  const last = shows.find(show => show.id === localStorage.getItem(LAST_SHOW));
  if(last) {
    load(last);
  }
} catch {
  status.textContent = 'The show list did not load. Reload the page to try again.';
}
