## What this repo is

A static blog hosted on Netlify. Posts are Markdown files in `posts/`; `scripts/build.mjs` builds them into `dist/`, and every push to `main` deploys the live site. See `README.md` for writing posts, `GLOSSARY.md` for the terms.

## Agent skills

### Issue tracker

Issues live in Linear: team `TH`, every issue labelled `koding-testapp`, through the `linear-trondhindenes` MCP server. Small work is one standalone ticket; a larger feature is a parent ticket with sub-tickets. No Linear projects. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Issue lifecycle

Every change tied to a Linear issue moves it through: **In Progress** as your
first write, before any code → **Review** right after `gh pr create`, with the
PR linked → **Done** once the PR is merged. This holds for subagents too; put
these steps in their prompts.

A parent ticket never gets a PR of its own; it follows its sub-tickets:
**In Progress** as soon as one of them is In Progress, **Done** once the last
one is Done or Canceled (**Canceled** if every one was Canceled).

**Reconcile** at the start of every session and whenever the user says a PR
was merged: list the `koding-testapp` issues in Review, check each linked PR with
`gh pr view <n> --json state`, and set every merged one to Done, including
issues a merged PR delivered on another issue's behalf ("Resolves TH-125").
Then bring each touched parent ticket's status in line. Report what you moved.

## Local checks

Run `npm run build`: it fails, naming the file, if a Post's front matter is missing a title or has an invalid date. To look at the site, claim a port first, then `PORT=$(whamming port claim --prefer 8080 --purpose "blog preview") npm run preview`.
