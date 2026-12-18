# Hosted Muster prototype

Open <https://swenor-consulting.github.io/muster-prototype/> to explore the
sample account. Start on Overview, open Machines, or use **Add New Machine**
to preview setup. **Overview → Preview first-job setup** opens the separate
sample pool, from its first machine through its first GitHub Actions job.
You can also find it under **Switch pool → New pool**, **Account menu → Preview
first visit**, or **Settings → Preview first visit**.
Use **Problems → Preview a similar size** or **Preview a report** to explore
problems, and **Settings → Manage messages** to confirm a sample address without
sending email. **Jobs now**, **History**, and **Live view** show distinct sample
pictures, including what happens when the main machine stops answering.
Open a machine to preview Pause and Resume, or use the machine row’s
**Removal** action. In **Add New Machine**, preview Cedar’s pending removal
to see why it blocks a new command and go straight to its removal steps.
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
