# Issue tracker: Linear

Issues and specs for this repo live in Linear, workspace **Trond Hindenes**
(`https://linear.app/trondhindenes`), team **Trond Hindenes** (key `TH`).
All operations go through the `linear-trondhindenes` MCP server configured in
`.mcp.json`; there is no CLI. If its tools are missing, run `/mcp` and
authenticate before doing anything else.

## Repo scope

The team is shared with other repos. **Every issue belonging to this repo
carries the label `koding-testapp`.** Add it on create, and filter by it
(`list_issues` with `label: "koding-testapp"`) whenever a skill asks for "the open
issues" or "the backlog". An issue without the label is not ours.

This repo does not use Linear projects or initiatives. The `koding-testapp`
projects and the `koding-testapp` initiative (I-7) are from before this
convention and are all completed; leave them as they are, and don't create
new ones.

## Conventions

- **Small work = a standalone ticket.** One issue with no parent:
  `save_issue` with `team: "TH"`, `addLabels: ["koding-testapp", ...]`.
- **Feature = a parent ticket with sub-tickets.** Work too big for one PR is a
  parent issue named after the feature, with the feature's spec in its
  description. Each piece of work is a sub-issue of it: `save_issue` with
  `team: "TH"`, `parentId: "TH-<parent>"`, `addLabels: ["koding-testapp", ...]`.
  The parent is never worked on itself and never gets a PR; it gives its
  sub-tickets their context, and its status follows theirs (root `CLAUDE.md`,
  "Issue lifecycle").
- **Two levels at most.** A sub-ticket never has sub-tickets of its own. If
  one is too big, split the parent's work into more sub-tickets instead. The
  coding agent that picks up these tickets fails a deeper tree.
- **Titles** are plain; do not prefix them with `01:`-style numbers, Linear
  assigns `TH-<n>`.
- **Ticket body** is the issue description, in Markdown: *What to build*, the
  reasoning, then a checklist of acceptance criteria. Do not put `Status:` or
  `Blocked by:` lines in the body; those are fields (below).
- **Triage state** is a label from `triage-labels.md`, one at a time. Remove
  the previous role label when applying the next (`removeLabels`). It goes on
  the tickets that get worked: a standalone ticket, or each sub-ticket. A
  parent ticket carries none.
- **Workflow state** uses the team statuses: `Backlog` (not yet triaged),
  `Todo` (specified, unstarted), `In Progress`, `Review` (PR open), `Done`, `Canceled`,
  `Duplicate`. "Close" means `state: "Done"`; `wontfix` means the `wontfix`
  label plus `state: "Canceled"`.
- **Blocking** uses Linear's native relations: `blockedBy: ["TH-12"]` on
  `save_issue`. A ticket is unblocked when every blocker is `Done` or
  `Canceled`. Never encode blocking as prose.
- **Comments** use `save_comment` on the issue. Conversation history is the
  comment thread, oldest first.
- **Order within a feature** (among a parent's sub-tickets) is the issue
  number: lower `TH-<n>` was written first. Prefer the blocked-by graph over number order when they disagree.

## When a skill says "publish to the issue tracker"

1. One ticket: create it as a standalone ticket and skip to step 3.
2. Several tickets: find or create the parent ticket (`list_issues` with
   `label: "koding-testapp"` and a `query` for the feature, then `save_issue`
   with the spec as its description). Create one sub-ticket per ticket with
   `parentId` set to the parent, in dependency order so that `blockedBy` can
   name the identifiers already created.
3. Report the resulting `TH-<n>` identifiers and URLs back to the user.

## When a skill says "fetch the relevant ticket"

`get_issue` with the identifier (`TH-12`) and `includeRelations: true`, then
`list_comments` for the thread. The user will normally pass the identifier or
the Linear URL directly.

## Issue status rules

The issue lifecycle (In Progress → Review → Done, the parent ticket following
its sub-tickets, and reconciling merged PRs) is in the root `CLAUDE.md`,
under "Issue lifecycle", so it is in context on every task.

## Pull requests as a triage surface

**PRs as a request surface: no.** _(Set to `yes` if this repo treats external
GitHub PRs as feature requests; `/triage` reads this flag. PRs stay on GitHub
and are read with `gh pr view`; the triage roles would be applied as a linked
Linear issue, not as GitHub labels.)_

## Wayfinding operations

Used by `/wayfinder`. The **map** is a single issue with **child** issues as
tickets.

- **Map**: a parent ticket labelled `wayfinder:map` and `koding-testapp`,
  holding the Notes / Decisions-so-far / Fog body in its description.
- **Child ticket**: a sub-issue of the map (`parentId: "TH-<map>"`), labelled
  `wayfinder:<type>` (`research`/`prototype`/`grilling`/`task`) and
  `koding-testapp`, with the question in the description.
- **Blocking**: native `blockedBy` relations, as above.
- **Frontier**: `list_issues` with `parentId` set to the map, drop any with an
  open blocker or an assignee; lowest `TH-<n>` wins.
- **Claim**: `save_issue` with `assignee: "me"` and `state: "In Progress"`,
  the session's first write.
- **Resolve**: `save_comment` with the answer, then `save_issue` with
  `state: "Done"`, then patch the map's Decisions-so-far with a context
  pointer (gist + issue URL) using `save_issue` `patch`.
