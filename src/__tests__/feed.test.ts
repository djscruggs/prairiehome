import assert from 'node:assert/strict';
import {test} from 'node:test';
import {XMLParser, XMLValidator} from 'fast-xml-parser';
import type {Show} from '../archive.ts';
import {buildFeed, episodeTitle} from '../feed.ts';

const show: Show = {
  id: '57169', date: '2006-06-17', heading: '', guests: 'Robin & Linda Williams',
  host: 'Garrison Keillor', venue: 'Ravinia, Highland Park, IL',
  rebroadcast: false, summary: 'A <big> show.', performers: [], segments: [],
  audioUrl: 'https://example.com/a.mp3', seconds: 7149
};

test('episodeTitle combines the date, heading, and guests', () => {
  assert.equal(episodeTitle(show), 'Jun 17, 2006: Robin & Linda Williams');
  assert.equal(episodeTitle({...show, heading: 'Winterbound'}),
    'Jun 17, 2006: Winterbound, with Robin & Linda Williams');
  assert.equal(episodeTitle({...show, heading: 'Joke Show', guests: ''}),
    'Jun 17, 2006: Joke Show');
  assert.equal(episodeTitle({...show, guests: ''}), 'Jun 17, 2006');
});

test('buildFeed writes valid RSS with audio, duration, and air date', () => {
  const xml = buildFeed({
    title: 'Shows & more', description: 'All', siteUrl: 'https://example.com/',
    fileName: 'feed.xml', shows: [show]
  });
  assert.equal(XMLValidator.validate(xml), true);
  const channel = new XMLParser({ignoreAttributes: false}).parse(xml).rss.channel;
  assert.equal(channel.title, 'Shows & more');
  assert.equal(channel['atom:link']['@_href'], 'https://example.com/feed.xml');
  assert.equal(channel.item.enclosure['@_url'], 'https://example.com/a.mp3');
  assert.equal(channel.item.enclosure['@_length'], String(7149 * 16000));
  assert.equal(channel.item['itunes:duration'], 7149);
  assert.equal(new Date(channel.item.pubDate).toISOString().slice(0, 10), '2006-06-17');
  assert.match(channel.item.description, /A &lt;big&gt; show\./);
  assert.match(channel.item.description, /shows\/57169\.html/);
});
