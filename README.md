# Hosted Muster prototype

A clickable prototype of the Hosted Muster interface, published so the Muster
owner can click through every part and give feedback.

- **Sample data only.** Every name, figure and code on these pages is made up,
  and so is the command that adds a machine. Nothing here is connected to a
  real machine, pool, account or GitHub organization, and nothing you click
  changes anything outside your browser.
- **No secrets.** The command that adds a machine and the codes hold
  placeholder values that work nowhere.
- **Muster's own commands are real.** A command on these pages that runs
  `muster`, such as `sudo muster link`, is the real one from Muster's README,
  whether it stands in a quote marked "From the README", in a row of its own
  or in a sentence.
  The quotes and rows say so, none has a Copy button, and the commands are for
  your own machines, not for this site. `scripts/check.py` keeps Copy to the
  made-up command, the codes and the lines for a workflow file, and fails a
  real command that is not marked as one.
- **Not the product.** The pages are plain static files. The design they follow
  is the design of record in
  [swenor-consulting/muster](https://github.com/swenor-consulting/muster).

The site is at <https://swenor-consulting.github.io/muster-prototype/>.
Every screen has a Feedback button that opens a new issue here with the
screen's name filled in.

## A click-through, not a simulation

The prototype is for feedback on what each screen says and offers. It does not
work out what a pool would do, and it is judged against this contract.

- **State is kept between screens in three flows only.**
  - Adding a machine: Add a machine, then Machines and Your pools.
  - The first visit: First visit and the GitHub stand-in. The stand-in brings
    GitHub's return only to the attempt that opened it.
  - A removal, with the pause it is made of: the removal screens, then
    Machines, Your pools, the Add a machine screen (which gives no command
    while a removal is unfinished) and the problem about a removed machine.
    Apart from "Start over", a removal ends only when it finishes or, for
    "Let it finish, then remove", when its resume is reported.
    Once a pool's main machine is removed, Your pools and Account show the
    pool as gone; the bar at the top and the pool's own screens (Machines, its
    other tabs and Add a machine) keep showing it, and the removal screens say
    so.
- **Everything else you click belongs to its own screen.** A new pool name, a
  job size, a wait target, a price, a message address, an answered question:
  each lasts until you leave or reload that screen, and no other screen
  follows it. Coming back with the browser's Back button loads the screen
  again. The job counts under the tabs and every screen outside the three
  flows, with the bar at its top, show the sample as it starts. One value
  crosses in an address instead of being kept: the GitHub stand-in's return
  for a further organization (`github.html?show=org2=returned`).
- **Timers are described, not simulated.** No command or code on these pages
  runs out and nothing counts down; a time limit is stated in words. The Live
  view plays one fixed loop of sample reports.

Every screen says this in its "About this prototype" box. Only a screen that
names its flow (`<body data-keeps="machines">` or `<body data-keeps="first">`)
is given what is kept: `site/assets/app.js` treats a kept name as the page's
own everywhere else, the bar at the top included, and `scripts/check.py` fails
a screen that uses a kept name without naming its flow. Only the Live view's
script may move by itself.

## How it is built

Plain static files under `site/`, one HTML file per screen, with no build step.

- `site/assets/app.js` adds the same frame to every screen: the "Prototype:
  sample data" bar with the Feedback button, the top bar, the pool's tabs and
  its one-line summary, and the "About this prototype" box at the foot. For the
  three flows above it keeps what you clicked in the browser's own storage so
  the next screen shows it; "Start over" forgets it.
- A purple dashed box marked "Prototype control" stands in for something a real
  machine or GitHub would report. It is never part of the real site.
- `site/guide.html` opens every screen, part by part.
- `python3 scripts/check.py` is the whole check: every page parses, asks search
  engines to stay away, opens only files and anchors that exist, can be reached
  by clicking from the first page, shows none of the words the design rules
  out, and keeps to the contract above. The `ci` workflow runs it on every pull
  request; the `pages` workflow runs it again and publishes `site/` with GitHub
  Pages.

To look at it locally, serve `site/` and open `http://127.0.0.1:8000/`:

    python3 -m http.server --bind 127.0.0.1 --directory site 8000

Opened straight from the files instead, a browser may keep nothing between
them, and the three flows then stop at each screen's edge.
