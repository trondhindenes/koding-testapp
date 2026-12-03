## Agent skills

### Issue tracker

Issues live in Linear: team `TH`, every project and issue labelled `koding-testapp`, projects in the `koding-testapp` initiative, through the `linear-trondhindenes` MCP server. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Issue lifecycle

Every change tied to a Linear issue moves it through: **In Progress** as your
first write, before any code → **Review** right after `gh pr create`, with the
PR linked → **Done** once the PR is merged. This holds for subagents too; put
these steps in their prompts.

The issue's project follows its issues: **In Progress** as soon as one of its
issues is In Progress, **Completed** once its last issue is Done (or Canceled).

**Reconcile** at the start of every session and whenever the user says a PR
was merged: list the `koding-testapp` issues in Review, check each linked PR with
`gh pr view <n> --json state`, and set every merged one to Done, including
issues a merged PR delivered on another issue's behalf ("Resolves TH-125").
Then bring each touched project's status in line. Report what you moved.

## Local checks

Run `npm run check` for lint, typecheck and tests; run `npm run test:e2e:local` for e2e (it claims free ports with `whamming` when installed).
