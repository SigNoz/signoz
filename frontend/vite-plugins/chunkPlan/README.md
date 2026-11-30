# Chunk plan

Rolldown splits the lazy part of the app into about 670 chunks, so a page such as the logs explorer makes over 270 requests on a cold load. The chunk plan merges lazy chunks that the same pages load, so every page stays under `MAX_OBSERVED_REQUESTS` (39) requests in the browser.

## How it works

Production builds (`vite build`) run twice:

1. Pass 1 builds the same config with `write: false` and without the plugins that upload or write files (Sentry, compression, visualizer). `planChunks.ts` turns its output into a chunk graph.
2. `planTarget.ts` merges lazy chunks greedily until every page from `pages.json` makes at most `PLAN_TARGET` requests, first load included. Each step takes the merge that adds the fewest bytes per request saved, weighed over every page that loads either chunk. First-load chunks and dynamic entries are never merged, and no merge may close an import cycle.
3. Pass 2 is the real build. `applyChunkPlan.ts` adds one `name()` code-splitting group after the vendor and first-load groups, mapping each planned module to its group (`pm-0`, `pm-1`, ...), with `includeDependenciesRecursively: false`.

Pass 1 adds about 6 s to the build.

## Request target

`PLAN_TARGET` is 37: 39 observed, minus the uPlot stylesheet the app links at runtime on every page, minus one CSS file a large merged group can emit beyond what the planner counts.

## Page audiences

`pages.json` lists, per page, the modules of every JS chunk a real browser loaded on it: bit `i` of a module's mask means `pages[i]` loads it. Ids are relative to `frontend/`.

- A module id the build no longer has (a renamed or deleted file) is dropped, and the build warns with the share of ids missing.
- A chunk no page loads still counts through the dynamic entries that reach it, which weigh in against added bytes but carry no target.
- With no usable page data at all, every dynamic entry becomes a page with the target.

## Checks

The build fails when:

- pass 2 emits chunks whose membership differs from the plan (a group split, merged with something else, or a module lost);
- a chunk holding a planned group sits in a static import cycle.

The build warns when a page is over 38 requests in the final graph (39 with the runtime stylesheet), when the planner stops before the target, and when `pages.json` is stale.

## Turning it off

`SIGNOZ_CHUNK_PLAN=off pnpm build` builds without the plan. Dev, preview and Storybook builds never plan.

## Refreshing pages.json

The capture scripts live outside the repo for now, in the chunk-cache study's `pages/scripts/`:

1. Start a SigNoz stack with seeded data (`start-stack.sh`, `setup-data.mjs`) and serve a build of this tree from the Go server (`serve-build.sh`).
2. `record.mjs <label>` visits every page in a fresh browser context and records the chunks it loaded.
3. `map.mjs runs/<label>/record.json <dump.json>` maps the recorded files to module ids, using the chunk dump of the same build.
4. `to-repo.mjs <pages.json> <frontend-dir> frontend/vite-plugins/chunkPlan/pages.json` writes this file.

Refresh when the staleness warning reports more than a few percent, or when a page is added.
