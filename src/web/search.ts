import type {Show} from '../archive.ts';

export type SearchShow = Omit<Show, 'host'>;

export interface IndexedShow {
  show: SearchShow;
  names: string;
  details: string[];
  all: string;
}

export interface SearchOptions {
  query: string;
  year?: string;
  hideRebroadcasts?: boolean;
}

export interface SearchResult {
  show: SearchShow;
  context: string;
}

export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’‘]/g, '')
    .replaceAll('&', ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

// Matches only at the start of a word.
const hasPhrase = (text: string, phrase: string): boolean =>
  ` ${text}`.includes(` ${phrase}`);

export function indexShows(shows: SearchShow[]): IndexedShow[] {
  return [...shows]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(show => {
      const names = normalize(`${show.guests} | ${show.heading}`);
      const details = [
        ...show.performers, ...show.segments, show.venue, show.summary,
        new Date(show.date).toLocaleDateString('en-US', {
          month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC'
        })
      ];
      return {
        show, names, details, all: `${names} ${details.map(normalize).join(' ')}`
      };
    });
}

export function searchShows(
  index: IndexedShow[], {query, year, hideRebroadcasts}: SearchOptions
): SearchResult[] {
  const phrase = normalize(query);
  const words = phrase.split(' ');
  const tiers: SearchResult[][] = [[], [], []];
  for(const {show, names, details, all} of index) {
    if((year && !show.date.startsWith(year)) ||
      (hideRebroadcasts && show.rebroadcast)) {
      continue;
    }
    if(!phrase || hasPhrase(names, phrase)) {
      tiers[0]!.push({show, context: ''});
      continue;
    }
    const detail = details.find(text => hasPhrase(normalize(text), phrase));
    if(detail !== undefined) {
      tiers[1]!.push({show, context: detail});
    } else if(words.every(word => hasPhrase(all, word))) {
      tiers[2]!.push({show, context: ''});
    }
  }
  return tiers.flat();
}
