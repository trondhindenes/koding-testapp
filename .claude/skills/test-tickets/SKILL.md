---
name: test-tickets
description: Create meaningless test tickets in Linear (a parent ticket with sub-tickets) for the Software Factory coding agent to implement, so we can watch how it runs them. Use when the user asks for test tasks, dummy tickets or meaningless work, with or without conflicts between the sub-tickets.
---

This repo is a test bed for the Software Factory coding agent. The tickets made here are **throwaway work**: trivial file edits whose only purpose is to watch how the agent picks up, implements, merges and conflicts. The content does not matter; what matters is that every ticket is unambiguous and its overlap with the others is exactly what the user asked for.

Ticket conventions (team, labels, parent/sub-ticket shape) are in `docs/agents/issue-tracker.md`. Follow them.

## Inputs

Read these from the user's request. Use the default for anything not stated.

- **Count**: number of sub-tickets. Default 3.
- **Mode**: one of
  - `conflict`: every sub-ticket edits the same lines of the same file, and none blocks another, so their PRs collide.
  - `no-conflict`: every sub-ticket touches its own file only, so the PRs merge cleanly in any order.
  - `mixed`: some sub-tickets share a file, the rest have their own. Say which in the report.
  - `chained`: every sub-ticket edits the same file, each one `blockedBy` the previous, so they should run in sequence without conflict.

  Default `no-conflict`. If the request names neither conflicts nor their absence, ask.

## Steps

1. **Pick a run slug**: a short kebab-case word pair (`blue-otter`). All files of this run live under `playground/<slug>/`, so runs never touch each other or the real app. Check `playground/` on `main` so the slug is new.
2. **Design the sub-tickets.** Each is one tiny, concrete edit with an exact expected result, for example "create `playground/blue-otter/fruit.md` containing a Markdown list of exactly five fruits, alphabetical". Vary the flavour (lists, a short poem, a table, a counter value) so tickets are distinguishable. For overlap:
   - `conflict`: all sub-tickets write `playground/<slug>/shared.md` with different content for the same section (for example each sets the file's single line to a different animal). The file does not exist on `main`, so each branch creates it.
   - `chained`: the first creates `playground/<slug>/shared.md`; each later one appends its own section to it.
   - `no-conflict`: each writes `playground/<slug>/<own-name>.md`.
3. **Create the parent ticket** (`save_issue`, `team: "TH"`, `addLabels: ["koding-testapp"]`, `state: "Todo"`), titled `Test run <slug>: <mode>, <count> sub-tickets`. Description: one line saying this is throwaway work for exercising the coding agent, the folder `playground/<slug>/`, and the list of files each sub-ticket touches.
4. **Create each sub-ticket** in order (`parentId` set to the parent, `addLabels: ["koding-testapp", "repo:koding-testapp", "ready-for-agent"]`, `state: "Todo"`, plus `blockedBy` on the previous one in `chained` mode). The `repo:koding-testapp` label is the coding agent's repo label: it routes the ticket to this repo. Without it the agent's Routing has to guess, and a playground file gives it nothing to go on, so it fails the ticket. Body: *What to build* (the edit, with the exact path), then an acceptance checklist the agent can verify by reading the file. Write each as a normal task; the sub-ticket does not mention conflicts or the other sub-tickets.
5. **Report** to the user: the parent and sub-ticket identifiers with URLs, the file each touches, and the expected outcome (which PRs should conflict on which file, or that all should merge cleanly).

Done when every sub-ticket exists under the parent with its labels and relations set, and the report names the expected outcome.
