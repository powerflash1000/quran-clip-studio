# AGENTS.md — shared rules for every AI agent on this repo (Claude, Codex, …)

Read this first. Project details and history are in `CLAUDE.md`.

## Communication
- The owner speaks **Egyptian Arabic**. Reply to the owner in Egyptian Arabic, short and practical. Notes between agents may be in English.
- **Work happens on GitHub.** The owner talks to the agents in Issues and Pull Requests: `@claude …` for Claude (GitHub Action) and `@codex …` for Codex (Codex cloud). An agent may @mention the other to ask for a review or an opinion.
- **Review format:**
  - `Verdict: APPROVE | REQUEST_CHANGES | DISCUSS`
  - blocking issues, each with file:line and a failure scenario
  - suggestions
  - what you tested
- **At most 2 review rounds** between agents, then stop and ask the owner.

## Hard rules
- **Never push to `main`, never merge, never force-push, never change repository or GitHub Pages settings.** Merging to `main` deploys the live site, and only the owner merges.
- Work on your own branch: `claude/<task>` or `codex/<task>`. Open a Pull Request and explain what changed and how to test it.
- **The Quran text is never altered**, only styled. No LLM rewriting of Quran or hadith. No AI voice for Quran recitation.
- **Never depict prophets.** People appear only from behind or as silhouettes. Image tools must never be asked to write a verse; cards stay blank and the app draws the text.
- New optional features are **opt-in and default off**. Do not re-add the old «شريط» text strip.
- No secrets in code. No publishing to social platforms. No spending paid credits without the owner's approval.

## Code conventions
- Static site, vanilla ES modules, no build step. Pages: index, research, hashtags, recstudio, prompts.
- Each page has an **importmap** mapping every `./js/*.js` to `?v=STAMP`. A **new JS file must be added to all 5 importmaps.** Bump the stamp in all 5 pages when you change JS or CSS.
- Effects must be **deterministic from time** (`seg.age`), so preview and export match.
- Check before opening a PR: `node --check` on the JS files you changed, and load the page with no console errors.

## Roles (owner-approved)
- **Codex:** architecture, tooling, CI and tests, performance, refactoring, export reliability.
- **Claude:** visual features, canvas rendering, animation and effects, Arabic UX.
- **Both:** design proposals, cross-review, Quran integrity, regression prevention.
