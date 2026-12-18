# Hosted Muster prototype

Open <https://swenor-consulting.github.io/muster-prototype/> to explore the
sample account. Start on Overview, open Machines, or use **Add New Machine**
to preview setup. In **Settings → Preview first visit**, try a separate sample
account from the first machine through the first GitHub Actions job.
Use **Problems → Preview a report** to see how reporting affects problems,
and **Settings → Manage messages** to confirm a sample address without
sending email. **Jobs now**, **History**, and **Live view** show distinct sample
pictures, including what happens when the main machine stops answering.
Open a machine to preview Pause and Resume, or use **View removal steps**
to try removal and see why a pending removal holds Add New Machine.
**Machines → Preview a change** compares seven sample days without changing
the pool. **Job sizes** shows workflow values and sample size changes.
**Settings → Manage organizations** previews confirming a second GitHub
organization on the main machine without contacting GitHub.
**Feedback** opens a public GitHub issue with the screen name filled in.

The prototype does not connect to Hosted Muster, GitHub sign-in or any
machine. Names and results are examples. The add command is a shell comment
with an invalid address; it does not install anything. The removal page quotes
Muster’s README for reference, not for execution. Sample changes stay in
the tab, and **About this prototype → Start over** resets them.

The [Muster design brief](https://github.com/swenor-consulting/muster/blob/main/docs/design-brief.md)
is the design of record for production and planned behavior.

## Run locally

Requires Node.js 24.

```sh
npm ci
npm run dev
```

Open the `/muster-prototype/` address printed by Vite. To check the
production build and its navigation, wording and sample flows:

```sh
npm run check
npm run build
npx playwright install chromium
npm test
```

The site uses Vite, React, Tailwind CSS, shadcn/ui, Lucide and Recharts.
GitHub Actions runs the checks on pull requests and publishes the static
build to GitHub Pages from `main`.
