// Pure functions that turn archive HTML into show records.
import * as cheerio from 'cheerio';

export interface Show {
  id: string;
  date: string;
  heading: string;
  guests: string;
  host: string;
  venue: string;
  rebroadcast: boolean;
  summary: string;
  performers: string[];
  segments: string[];
  audioUrl: string;
  seconds: number;
}

const DATE = /^[A-Z][a-z]+ \d{1,2}, \d{4}$/;
// Regulars stay searchable but do not appear in the guest list.
const REGULAR = /^(Garrison Keillor|Tim Russell|Sue Scott|Fred Newman|Tom Keith|Rich(ard)? Dworsky\b.*|.*Shoe Band\b.*)$/i;

export function repairText(text: string): string {
  return text
    // Some source text is UTF-8 that was decoded as Latin-1.
    .replace(/[\u00c2-\u00f4][\u0080-\u00bf]+/g, match => {
      const decoded = Buffer.from(match, 'latin1').toString('utf8');
      return decoded.includes('\ufffd') ? match : decoded;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseListing(html: string): Map<string, string> {
  const $ = cheerio.load(html);
  const summaries = new Map<string, string>();
  $('a.mod_header').each((_, link) => {
    const id = $(link).attr('href')?.match(/(\d+)\.html/)?.[1];
    if(id) {
      summaries.set(
        id, repairText($(link).nextAll('.story_body').first().text()));
    }
  });
  return summaries;
}

function toIsoDate(text: string): string {
  return new Date(`${text} UTC`).toISOString().slice(0, 10);
}

function parseSeconds(duration: string): number {
  const [, h, m, s] = duration.match(/^PT(\d+)H(\d+)M(\d+)S$/) ?? [];
  return Number(h ?? 0) * 3600 + Number(m ?? 0) * 60 + Number(s ?? 0);
}

function splitHeading(title: string): {heading: string; guests: string} {
  const [, before = title, guests = ''] =
    title.match(/^(.*?\b(?:re)?broadcast\b.*?)\s+with\s+(.*)$/i) ?? [];
  const heading = before
    .replace(/^Classic Rebroadcast:\s*/i, '')
    .replace(/^[A-Z][a-z]+ \d{1,2}[,.] \d{4}\s*/, '')
    .replace(/\s*\b(?:classic )?(?:re)?broadcast$/i, '');
  return {heading, guests};
}

function isRebroadcast(title: string, url: string, summary: string): boolean {
  if(/\brebroadcast\b/i.test(title) || url.includes('rebroadcast')) {
    return true;
  }
  return !/\bbroadcast\b/i.test(title) &&
    /\bre-?broadcast(s|ing)?\b|\brepeats?\b|\breplay\b|\brewind\b|\blook(ing)? back (to|at)\b|\boriginally (from|broadcast)\b/i
      .test(summary.slice(0, 250));
}

export function parseShow(
  id: string, html: string, summary: string
): Show | null {
  const $ = cheerio.load(html);
  const json = $('script[data-bragi-audio]').first().text();
  if(!json) {
    return null;
  }
  const audio = JSON.parse(json) as {contentUrl: string; duration?: string};
  const texts = (selector: string) =>
    $(selector).map((_, element) => repairText($(element).text())).get();

  const dates = texts('.info_header span').filter(text => DATE.test(text));
  if(!dates[0]) {
    throw new Error(`Show ${id} has no date.`);
  }
  const title = repairText($('h1').first().text());
  const {heading, guests} = splitHeading(title);
  const performers = [...new Set(texts('h3.hdg-tag'))].filter(Boolean);
  const segments = $('.playlist_item')
    .map((_, element) => repairText($(element).attr('data-title') ?? ''))
    .get()
    .filter(text => text && !/^A Prairie Home Companion for /.test(text));

  return {
    id,
    date: toIsoDate(dates[0]),
    heading,
    guests: guests || performers.filter(name => !REGULAR.test(name)).join(', '),
    host: repairText($.root().text()).match(
      /hosted by ((?:[A-Z][a-z]+ ?){2})/)?.[1]?.trim() ?? '',
    venue: repairText($('.info_body').first().text())
      .replace(/^From /, '').replace(/ \| /g, ', '),
    rebroadcast: isRebroadcast(title, audio.contentUrl, summary),
    summary,
    performers,
    segments,
    audioUrl: audio.contentUrl,
    seconds: parseSeconds(audio.duration ?? '')
  };
}
