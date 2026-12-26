import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parseListing, parseShow, repairText} from '../archive.ts';

const listing = `<ul><li><div class="mod box"><a class="mod_image" href="../57169.html"></a></div>
<a class="mod_header" href="../57169.html"><h3>June 17, 2006 broadcast with Alice Peacock, and Robin &amp; Linda Williams</h3></a>
<div class="mod_body story_body"><p><p>From the <a href="x">Ravinia
Festival</a>.</p></div></li></ul>`;

function page({
  heading = 'June 17, 2006 broadcast with Alice Peacock',
  spans = ['June 17, 2006'], performers = [] as string[], audio = true,
  file = '/o/phc/2006/06/17/phc_20060617_128.mp3'
} = {}): string {
  const json = JSON.stringify({
    '@type': 'AudioObject', contentUrl: `https://play.publicradio.org${file}`,
    duration: 'PT01H59M09S'
  });
  return `<h1>${heading}</h1><div>hosted by Garrison Keillor</div>
    <div class="info_header">${spans.map(s => `<span>${s}</span>`).join('')}</div>
    <div class="info_body"><div>From Ravinia | Highland Park, IL</div></div>
    ${audio ? `<script data-bragi-audio="true" type="application/ld+json">${json}</script>` : ''}
    <ul><li class="playlist_item" data-title="A Prairie Home Companion for June 17, 2006"></li>
    <li class="playlist_item" data-title="Tishomingo Blues"></li></ul>
    ${performers.map(p => `<h3 class="hdg hdg-tag">${p}</h3>`).join('')}`;
}

test('repairText fixes double-encoded characters and keeps real accents', () => {
  assert.equal(repairText('friends \u00e2\u0080\u0094 actors'), 'friends — actors');
  assert.equal(repairText('Ständchen,  Renée'), 'Ständchen, Renée');
});

test('parseListing maps each show to its summary', () => {
  assert.deepEqual([...parseListing(listing)],
    [['57169', 'From the Ravinia Festival.']]);
});

test('parseShow reads the date, guests, venue, and audio', () => {
  assert.deepEqual(parseShow('57169', page(), 'Summary.'), {
    id: '57169',
    date: '2006-06-17',
    heading: '',
    guests: 'Alice Peacock',
    host: 'Garrison Keillor',
    venue: 'Ravinia, Highland Park, IL',
    rebroadcast: false,
    summary: 'Summary.',
    performers: [],
    segments: ['Tishomingo Blues'],
    audioUrl: 'https://play.publicradio.org/o/phc/2006/06/17/phc_20060617_128.mp3',
    seconds: 7149
  });
});

test('parseShow returns null when a show has no audio', () => {
  assert.equal(parseShow('1', page({audio: false}), ''), null);
});

test('parseShow uses performers when the title does not name guests', () => {
  const show = parseShow('1', page({
    heading: 'Dream Down A Well',
    spans: ['Show #1569', 'June 17, 2006'],
    performers: ['Della Mae', 'Garrison Keillor', 'Tim Russell',
      "The Guy's All-Star Shoe Band - June 8, 2013",
      'Rich Dworsky and The Mardi Gras Boys - February 13, 2016']
  }), 'A live broadcast.');
  assert.equal(show?.heading, 'Dream Down A Well');
  assert.equal(show?.guests, 'Della Mae');
  assert.equal(show?.date, '2006-06-17');
  assert.ok(show?.performers.includes('Tim Russell'));
});

test('parseShow uses the air date when the page also lists an original date', () => {
  const show = parseShow('1', page({
    heading: 'January 4, 1997 Talent from Towns Under Two Thousand rebroadcast',
    spans: ['January 4, 1997', 'Rebroadcast from March 30, 1996']
  }), '');
  assert.equal(show?.date, '1997-01-04');
  assert.equal(show?.heading, 'Talent from Towns Under Two Thousand');
  assert.equal(show?.guests, '');
  assert.equal(show?.rebroadcast, true);
});

test('parseShow detects rebroadcasts from the heading, file, or summary', () => {
  const rebroadcast = (options: Parameters<typeof page>[0], summary = '') =>
    parseShow('1', page(options), summary)?.rebroadcast;
  assert.equal(rebroadcast({heading: 'April 9, 2005 rebroadcast with Odetta'}), true);
  assert.equal(rebroadcast({file: '/o/phc_rebroadcast/x.mp3'}), true);
  assert.equal(rebroadcast({heading: 'Fram! Fram!'},
    'One final summer repeat - a show originally from November 2011.'), true);
  assert.equal(rebroadcast({heading: 'Winterbound'}, 'A live broadcast.'), false);
  assert.equal(rebroadcast({heading: 'June 17, 2006 broadcast with Odetta'},
    'Next week, a rebroadcast of our cruise show.'), false);
});

test('parseShow keeps guests from classic rebroadcast headings', () => {
  const show = parseShow('1', page({
    heading: 'Classic Rebroadcast: November 29, 2014 with Nick Lowe and Renee Fleming'
  }), '');
  assert.equal(show?.guests, 'Nick Lowe and Renee Fleming');
  assert.equal(show?.heading, '');
});

test('parseShow detects the phrases that untitled repeats use', () => {
  const rebroadcast = (summary: string) =>
    parseShow('1', page({heading: 'Winding Road'}), summary)?.rebroadcast;
  for(const summary of [
    'This week, we kick off our summer repeats with a classic.',
    'This week, we\'re rebroadcasting a show from January 2012.',
    'The first of two winter rebroadcasts.',
    'This week, a rewind to March 2013.',
    'This week: we\'re looking back to June 2002.',
    'A look back at a broadcast from The Town Hall in April 2009.',
    'A summer replay of our 2011 Hawaiian show.',
    'A show originally broadcast from The Fitzgerald Theater.'
  ]) {
    assert.equal(rebroadcast(summary), true, summary);
  }
  assert.equal(rebroadcast('We head back out West for a broadcast.'), false);
});
