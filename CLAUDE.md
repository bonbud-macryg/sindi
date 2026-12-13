# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Sindi is an RSS/Atom aggregator for Urbit (Groundwire). It ships as one desk, `%sindi`, with two agents: `%sindi` and `%sindi-fileserver`. The repo has no tests and no linter.

## Build and deploy

`build.zig` assembles the desk. It does not compile anything.

```
zig build                     # copy /desk plus imported dependency files into zig-out/
zig build -Ddesk=<pier-desk>  # same, then replace the pier's desk dir with zig-out/
zig build clean               # remove zig-out/
zig build clear               # remove zig-out/ and the cached dependency clones
```

The `dependencies` array in `build.zig` lists every file the desk imports from other repos:

- `rss-sub` comes from the local checkout at `../rss-sub` (its `dist/` dir), not GitHub. That checkout differs from the published version.
- `base-dev` (urbit/urbit) and `landscape` (tloncorp/landscape) come from pinned commits.

To use a new library or mark from one of those repos, add its path to that list. Do not commit the imported files to `/desk`.

To deploy to a dev ship, never copy single files into the pier. Run `zig build -Ddesk=<pier>/sindi`, then `|commit %sindi` on the ship (or the MCP `commit-desk` tool). `.claude/settings.local.json` sets `DEPLOY_DESK` to the current dev pier's desk path.

## Architecture

### Agents

- `/app/sindi.hoon` holds state: a map from feed URL to a set of `$item:ui` (see `/sur/sindi.hoon`). It wraps itself in `+agent:rss-sub`, so the rss-sub library agent runs inside the same Gall agent and handles fetching and parsing. Sindi talks to it by poking and watching its own dap (`[our.bowl q.byk.bowl]`), on `/rss-sub/feeds` and `/rss-sub/feed/<url>`.
- `/app/sindi-fileserver.hoon` is a generic Clay file server. Leave it alone; configure it in `/app/fileserver/config.hoon`, which serves `/web` at `/apps/sindi`.

### Data flow

1. The UI pokes `%sindi-action` (`%add-feeds`, `%del-feed`, `%mark-read`). Sindi forwards add and delete to rss-sub as pokes.
2. rss-sub gives `%feed-added`, after which sindi watches that feed's path and receives one `%rss-item` or `%atom-entry` fact per item.
3. `+feed-items-to-ui` in `/lib/sindi.hoon` turns those facts into `$item:ui`, and `+merge-items` dedupes them by URL.

### Timers

Behn timers drive refresh on a quarter-hour grid. Sindi pokes rss-sub with `%refresh-now` at XX:10/25/40/55. The UI refresh fires five minutes later, at XX:00/15/30/45. `+filter-items` hides items newer than the last quarter-hour boundary, so new items appear only on those boundaries.

### Eyre cache

Sindi pushes responses into Eyre's runtime cache (`%set-response`) so the runtime serves common HTTP scries without waking the agent:

- `+cache-recent-items` caches the first page, `/~/scry/sindi/sindi/items/0/50.json`. Call it after every state change the UI should see.
- `+cache-feeds` caches each feed's first page, `/~/scry/sindi/sindi/feed/<knot>/items.json`, where the knot is `(scot %t url)`. Call it for a feed whenever its items change. `feedKnot()` in `app.js` rebuilds the same knot and must stay in step with Hoon's `+wood`.
- `+cache-icons` caches all 16 ring icons, `/~/scry/sindi/sindi/icon/<step>.mime`, once at init.

### UI

`/web` holds plain HTML, CSS, and JS, with no build step. `app.js` loads `@urbit/http-api` from unpkg, scries `/x/sindi/items/<offset>/<count>` for pages, and subscribes to `/x/sindi/items`, `/x/sindi/urls`, and `/x/sindi/icon` for live facts.

Some values exist on both sides and must stay in sync:

- `PAGE_SIZE` in `app.js` and `+page-size` in `/lib/sindi.hoon`.
- `iconUrl()` in `app.js` and `+icon-step` in `/lib/sindi.hoon`, which pick the icon for the current quarter hour of a four-hour UTC cycle.

## Conventions

Commit messages start with the area they touch: `ui:`, `app:`, `lib:`, `build:`, `landscape:`, `fileserver:`, or several joined, like `ui, app, lib:`.
