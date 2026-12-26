import type {Show} from './archive.ts';

const BYTES_PER_SECOND = 16_000; // The archive uses 128 kbps MP3 files.

const escapeXml = (text: string): string => text
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;');

export function episodeTitle(show: Show): string {
  const date = new Date(show.date).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'
  });
  const details = show.heading && show.guests ?
    `${show.heading}, with ${show.guests}` : show.heading || show.guests;
  return details ? `${date}: ${details}` : date;
}

function buildItem(show: Show): string {
  const page = `https://www.prairiehome.org/shows/${show.id}.html`;
  const notes = [
    show.summary, [show.venue, show.host && `Host: ${show.host}`]
      .filter(Boolean).join('. ')
  ].filter(Boolean).map(text => `<p>${escapeXml(text)}</p>`).join('') +
    `<p><a href="${page}">Show page</a></p>`;
  // Noon Central keeps the air date the same in every US time zone.
  const pubDate = new Date(`${show.date}T18:00:00Z`).toUTCString();
  return `    <item>
      <title>${escapeXml(episodeTitle(show))}</title>
      <description>${escapeXml(notes)}</description>
      <link>${page}</link>
      <guid isPermaLink="false">prairiehome-${show.id}</guid>
      <pubDate>${pubDate}</pubDate>
      <enclosure url="${escapeXml(show.audioUrl)}" length="${show.seconds * BYTES_PER_SECOND}" type="audio/mpeg"/>
      <itunes:duration>${show.seconds}</itunes:duration>
    </item>`;
}

export function buildFeed({title, description, siteUrl, fileName, shows}: {
  title: string;
  description: string;
  siteUrl: string;
  fileName: string;
  shows: Show[];
}): string {
  // itunes:block asks podcast directories not to list this feed.
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd">
  <channel>
    <title>${escapeXml(title)}</title>
    <description>${escapeXml(description)}</description>
    <link>${siteUrl}</link>
    <atom:link href="${siteUrl}${fileName}" rel="self" type="application/rss+xml"/>
    <language>en</language>
    <itunes:author>Garrison Keillor</itunes:author>
    <itunes:image href="${siteUrl}cover.png"/>
    <itunes:explicit>false</itunes:explicit>
    <itunes:block>Yes</itunes:block>
${shows.map(buildItem).join('\n')}
  </channel>
</rss>
`;
}
