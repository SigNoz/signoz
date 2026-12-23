# Chunk plan

Rolldown splits the lazy part of the app into about 690 chunks, so a page such as the logs explorer makes over 280 requests on a cold load. The chunk plan merges lazy chunks that the same pages load, so every page stays under `MAX_OBSERVED_REQUESTS` (92) requests in the browser.

The plan is stateless: it is computed from the build's own chunk graph, with no recorded pages, no stored change rates, no name lock and no git history. Two builds of the same tree give the same files.

## How it works

Production builds (`vite build`) run twice:

1. Pass 1 builds the same config with `write: false` and without the plugins that write files (compression, visualizer); Sentry runs without uploads or debug ids, so a build with Sentry gets the same plan as one without. `planChunks.ts` turns its output into a chunk graph.
2. `staticPages.ts` derives the pages from that graph (see Static pages).
3. `planTarget.ts` merges lazy chunks greedily until every page makes at most `PLAN_TARGET` requests, first load included. Each step takes the merge with the lowest cost per request saved, weighed over every page that loads either chunk: the bytes it adds to those pages plus `CHURN_WEIGHT` times the bytes it adds to what a returning visitor re-downloads per release (see Cache across releases). First-load chunks and dynamic entries are never merged, and no merge may close an import cycle.
4. Pass 2 is the real build. `applyChunkPlan.ts` adds one `name()` code-splitting group after the vendor and first-load groups, mapping each planned module to its group (`pm-<largest chunk>`, see Group names), with `includeDependenciesRecursively: false`.

The plan adds about 7 s to the build: 4 s for pass 1 and 3 s to pick the merges.

## Request target

`PLAN_TARGET` is 90: 92 observed, minus the uPlot stylesheet the app links at runtime on every page, minus one CSS file a large merged group can emit beyond what the planner counts.

The target trades cold loads against the cache across releases. Each merge saves requests, but a merged file is renamed when any of its chunks changes, and the planner cannot see that its own merges reshuffle when a release adds or moves lazy chunks. At 90 the explorers load 1.4 to 1.5 s faster than without a plan (Lighthouse LCP, HTTP/1.1 at 20 Mbps) and a returning visitor re-downloads about 1.5 times as much per release. At 37 the cold load is at most 0.2 s faster than at 90, and the re-downloads double.

## Static pages

Each route chunk (a dynamic entry that first load imports) is a page. Every chain of nested dynamic entries below it, up to `STATIC_PAGES_DEPTH` levels (1), is one more page: a tab or drawer opens on top of the route, one at a time. Nested entries are found through the static closure of the previous chunk. A chunk with more than `STATIC_PAGES_MAX_FANOUT` dynamic imports is a lookup (icons, a glob of data files), so it adds no pages. A nested entry whose chunk holds only npm package code (`node_modules/` modules and virtual helpers) is a library loading its own parts on demand (Monaco language highlighters, locales), not a tab, so it adds no page and is not followed; `STATIC_PAGES_SKIP_NPM` turns that off. A route that another route imports dynamically joins that route's page.

The pages are conservative, so they cover pages nobody recorded. Dynamic entries that no page reaches still weigh in against added bytes but carry no target. With no page at all, every dynamic entry becomes a page with the target.

## Cache across releases

A merged file is renamed when any of its chunks changes, so the planner keeps chunks that change often out of large files that rarely do. A chunk survives a release with probability `(1 - CHUNK_RENAME_RATE)` times the product of `(1 - rate)` over its modules. `CHUNK_RENAME_RATE` (0.5) covers renames with no module change (the chunk's export or import list). The rate of a module comes from its key alone (`tierRates.ts`), the chance that one release changes it:

| module | rate |
| --- | ---: |
| npm package | 0.01 |
| `@signozhq/*` package | 0.15 |
| `dompurify`, `axios`, `uuid`, `react-router`, `react-resizable-panels` | 0.10 |
| `src/` file | 0.05 |
| `src/api/generated/` file | 0.10 |

The values come from the 30 releases between v0.131.1 and main: 299 of 332 bundled packages never changed, `@signozhq/ui` and `design-tokens` changed in 3 releases, the five listed packages in 3 or 4, `src/` files 0.051 times per release and generated files 0.100. They are constants, not read at build time. Change them only with new measurements.

## Group names

Group names are import map keys: a group whose name changes renames every chunk that imports it. A group is named `pm-` plus the name of its largest pass 1 chunk (rendered bytes, ties by name), for example `pm-QueryBuilderV2`, so it keeps its name while that chunk keeps its name. Characters other than letters, digits, `_`, `.` and `-` become `_`. Groups whose largest chunk has the same name are ordered by their first module path, and each one after the first adds a counter from `-2` until its name is free (`groupNames.ts`).

## Checks

The build fails when:

- a chunk imports a file that is not in the chunk graph;
- pass 2 emits chunks whose membership differs from the plan (a group split, merged with something else, or a module lost);
- a chunk holding a planned group sits in a static import cycle.

The `build` job in `goci.yaml` runs them on every pull request, with the Sentry plugin on and its uploads off (`SIGNOZ_SENTRY_UPLOAD=off`). Group names do not affect these checks. The build warns when a page is over 91 requests in the final graph (92 with the runtime stylesheet) and when the planner stops before the target.

## Turning it off

`SIGNOZ_CHUNK_PLAN=off pnpm build` builds without the plan. Dev, preview and Storybook builds never plan; `pnpm storybook:build` sets the variable itself.

## Verifying

- `pnpm jest chunkPlan` runs the planner tests.
- A build prints `chunk plan: N lazy chunks merged into M groups (target 90, target)` and `chunk plan: pass 2 matches the plan; at most 91 requests per page`, with no planner warning.
- Two builds of one tree emit the same file names and bytes.
