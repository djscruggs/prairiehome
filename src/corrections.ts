import type {Show} from './archive.ts';

const AUDIO = 'https://play.publicradio.org/api-2.0.1/o/phc';

// Fixes for errors in the archive pages, by show ID.
export const corrections: Record<string, Partial<Show>> = {
  // The page links a "News from Lake Wobegon" clip instead of the full show.
  44457: {audioUrl: `${AUDIO}/2013/06/22/phc_20130622_128.mp3`, seconds: 7140},
  47521: {audioUrl: `${AUDIO}/2013/02/16/phc_20130216_128.mp3`, seconds: 7139},
  // The page gives a duration of zero.
  50617: {seconds: 7139},
  // The page links a file that no longer exists at that path.
  53855: {audioUrl: `${AUDIO}/2016/10/15/aphc_gk_rb_20161015_128.mp3`},
  54469: {audioUrl: `${AUDIO}/2016/12/24/aphc_gk_rb_20161224_128.mp3`},
  // The page links the recording from the following week.
  57057: {audioUrl: `${AUDIO}/2007/04/21/phc_20070421_128.mp3`, seconds: 7140}
};
