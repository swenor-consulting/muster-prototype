# Hosted Muster prototype

A clickable prototype of the Hosted Muster interface, published so the Muster
owner can click through every part and give feedback.

- **Sample data only.** Every name, figure and command on these pages is made
  up. Nothing here is connected to a real machine, pool, account or GitHub
  organization, and nothing you click changes anything outside your browser.
- **No secrets.** The commands shown hold placeholder values that work nowhere.
- **Not the product.** The pages are plain static files. The design they follow
  is the design of record in
  [swenor-consulting/muster](https://github.com/swenor-consulting/muster).

The site is at <https://swenor-consulting.github.io/muster-prototype/>.
Every screen has a Feedback button that opens a new issue here with the
screen's name filled in.

## How it is built

Plain static files under `site/`, one HTML file per screen, with no build step.

- `site/assets/app.js` adds the same frame to every screen: the "Prototype:
  sample data" bar with the Feedback button, the top bar, the pool's tabs and
  its one-line summary. It also keeps what you clicked (a rename, a pause, an
  added size) in the browser's own storage so the next screen shows it.
  "Start over" forgets it.
- A purple dashed box marked "Prototype control" stands in for something a real
  machine or GitHub would report. It is never part of the real site.
- `site/guide.html` opens every screen, part by part.
- `python3 scripts/check.py` is the whole check: every page parses, asks search
  engines to stay away, opens only files and anchors that exist, can be reached
  by clicking from the first page, and shows none of the words the design rules
  out. The `ci` workflow runs it on every pull request; the `pages` workflow
  runs it again and publishes `site/` with GitHub Pages.

To look at it locally, open `site/index.html` in a browser.
