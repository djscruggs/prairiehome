import assert from 'node:assert/strict';
import {test} from 'node:test';
import {indexShows, normalize, searchShows} from '../web/search.ts';
import type {SearchShow} from '../web/search.ts';

const make = (id: string, overrides: Partial<SearchShow>): SearchShow => ({
  id, date: '2000-01-01', heading: '', guests: '', venue: '', rebroadcast: false,
  summary: '', performers: [], segments: [], audioUrl: '', seconds: 0, ...overrides
});
const index = indexShows([
  make('segment', {date: '2010-01-01', segments: ['Duet with Chet Atkins']}),
  make('guest', {date: '1985-11-16', guests: 'Chet Atkins and Taj Mahal'}),
  make('split', {date: '2015-01-01', guests: 'Chet Baker and Juan Atkins'}),
  make('repeat', {date: '1999-01-01', guests: 'Renée Fleming', rebroadcast: true}),
  make('duo', {date: '2001-01-01', guests: "Robin & Linda Williams, Aoife O'Donovan"})
]);
const ids = (query: string, options = {}) =>
  searchShows(index, {query, ...options}).map(r => r.show.id);

test('normalize ignores case, accents, and punctuation', () => {
  assert.equal(normalize("Renée O’Donovan & The  Boys!"), 'renee odonovan and the boys');
});

test('a guest match ranks above a mention in the show', () => {
  assert.deepEqual(ids('chet atkins').slice(0, 2), ['guest', 'segment']);
});

test('separate word matches rank below a full name match', () => {
  assert.deepEqual(ids('chet atkins'), ['guest', 'segment', 'split']);
});

test('search accepts typed variations of a name', () => {
  assert.deepEqual(ids('renee flem'), ['repeat']);
  assert.deepEqual(ids('robin and linda'), ['duo']);
  assert.deepEqual(ids('odonovan'), ['duo']);
  assert.deepEqual(ids("o'donovan"), ['duo']);
});

test('search matches from the start of a word', () => {
  assert.deepEqual(ids('hal'), []);
});

test('filters apply with and without a query', () => {
  assert.deepEqual(ids('', {year: '1985'}), ['guest']);
  assert.deepEqual(ids('fleming', {hideRebroadcasts: true}), []);
});

test('an empty query lists every show, newest first', () => {
  assert.deepEqual(ids(''), ['split', 'segment', 'duo', 'repeat', 'guest']);
});

test('results explain matches that are not in the guest list', () => {
  const results = searchShows(index, {query: 'chet atkins'});
  assert.equal(results[0]?.context, '');
  assert.equal(results[1]?.context, 'Duet with Chet Atkins');
});
