# Prairie Home archive

Podcast feeds and guest search for the
[Prairie Home Companion archive](https://www.prairiehome.org/).

- **Search page:** https://djscruggs.github.io/prairiehome/
- **Original broadcasts feed:** https://djscruggs.github.io/prairiehome/feed.xml
- **Rebroadcasts feed:** https://djscruggs.github.io/prairiehome/rebroadcasts.xml

This is an unofficial index. Audio streams from the publisher. This project does
not copy it.

## How it works

The archive is no longer updated, so nothing runs on a schedule. Each step saves
its output:

| Command | Reads | Writes |
|---|---|---|
| `npm run crawl` | `prairiehome.org` | `.cache/` (not committed) |
| `npm run parse` | `.cache/` | `data/shows.json` |
| `npm run build` | `data/shows.json`, `src/web/` | `docs/` |

GitHub Pages serves `docs/` from `main`. To publish a change, run
`npm run build`, then commit and push `docs/`.

Requires Node.js 24 or later. Run `npm ci` first.
