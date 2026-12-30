# Storybook

Runs SigNoz pages and components with no backend: every request is answered by
msw, and the providers the app mounts at boot are replaced by story-controlled
values.

```bash
pnpm storybook          # dev server on :6006
pnpm storybook:build    # static build into storybook-static/
pnpm test:storybook     # build, then run every story through the test runner
```

`pnpm test:storybook` tests the static build, the same code users get. Extra
arguments go to `test-storybook`: runner flags, and story files to test only
those (`pnpm test:storybook src/components/NewSelect/stories/NewSelect.stories.tsx`).
Set `STORYBOOK_STATIC_DIR` to test an existing build instead of building one.
The build is served on `:6006`, so stop the dev server first.

On a pull request, CI tests only the stories that import a changed file, picked by
`scripts/select-stories.mjs` from the build's module graph. A change to
`.storybook/`, the build config, or anything the preview imports tests every
story, and so does the merge queue.

## Layout

| Path              | What lives there                                                       |
| ----------------- | ---------------------------------------------------------------------- |
| `runtime/`        | `resolveStory`: story context in, the world the story renders in out    |
| `controls/`       | Declaring controls (`defineStoryMocks`) and composing mock modules      |
| `globals/`        | The mock modules every story carries: app shell and access             |
| `access/`         | What a permission grant allows, and the legacy role it derives          |
| `providers/`      | The Storybook adapter over the app's provider tree in `src/app/`        |
| `navigation/`     | Keeping a story on its page, and reporting what it tried to leave for   |
| `msw/`            | The default handler set and the shell's endpoints                       |
| `mocks/`          | Modules aliased in place of the app's own                               |
| `decorators/`     | `withProviders` (global) and `withCanvas` (opt-in per component)        |
| `docs/`           | The `Docs/*` pages, the docs page template, and the sidebar order       |
| `foundations/`    | Cross-cutting stories with no single owning component, and their fixtures |
| `play/`           | Queries shared by `play` functions                                      |

A page's own mocks live with the page, not here. See [Adding a page
story](#adding-a-page-story).

## The sidebar

Titles mirror the app's own side nav (`container/SideNav/menuItems.tsx`):
`Pages/<Area>/<Page>`, where the area is the nav section and the page is the
label the nav gives it, so a page sits where someone would click it in the
product. The leaf is the product's label rather than the component's name, never
repeats its area (`Alerts/Rules`, not `Alerts/AlertRules`), and never shares a
name with a sibling folder: a page beside its own detail page is `List`, or
`Overview` for a tab strip.

The `storySort.order` literal in `.storybook/preview.tsx` carries the order of
every level, mirroring the nav again. Anything missing from a level falls to the
end of it, so a new story shows up at the bottom of its area rather than not at
all.

Tags on the meta are what the sidebar's tag filter reads: `authz` (the page gates
UI on permission checks through `lib/authz`), `role-gated` (it still branches on
the legacy role), `beta`, `legacy` (superseded but still routed) and `play` (a
state the story reaches by interacting). `autodocs` comes from `preview.tsx` and
is never written on a meta.

`Components/<Component>` and `Foundations/<Concern>` sit beside `Pages`, for the
shared pieces a page is assembled from and for the cross-cutting behaviour no
single page owns (feedback, layering, tooltips). Neither is in the
`storySort.order` literal, so both land after `Pages`, in file order.

## Docs pages

`@storybook/addon-docs` is on, and `preview.tsx` tags every story `autodocs`, so
each page gets a Docs page: the doc comment above its `const meta`, the controls
table, and one row per state from the story's own doc comment. Those comments are
the page's documentation; without the addon they render nowhere.

`docs/PageDocs.tsx` replaces Storybook's default template, which renders a canvas
per story. A page story is the whole app behind msw, so that is one boot per
state; this one renders no canvas and lists every state as a link.

`docs/*.mdx` are the `Docs/*` pages in the sidebar: `Introduction`, for someone
opening Storybook for the first time. This README is the reference and stays a
file; it is not rendered in the sidebar.

`docs/ThemedDocsContainer.tsx` is the container for every docs page. It themes
the page off the theme toolbar, which Storybook's own container does not do, and
it lets the page scroll: a docs page renders in the story iframe, where
`styles.scss` pins `html` and `body` with `overflow: hidden` for `AppLayout`.
Both are undone when the page unmounts, so a story keeps the viewport the app
expects.

MDX here is not GFM: a pipe table renders as its own pipes. Write the table as
JSX and Storybook's docs styles pick it up.

## What a story gets for free

`withProviders` (global decorator, `.storybook/preview.tsx`) wraps every story in
`StorybookProviders`, the Storybook adapter over the app's own provider tree.
That tree is not a copy: `src/index.tsx` and `src/AppRoutes/index.tsx` mount the
same three components, and each leaves the pieces a runner has to choose as
props.

| Component               | What it holds                                                         | What the runner chooses               |
| ----------------------- | --------------------------------------------------------------------- | ------------------------------------- |
| `app/AppProviders`      | Helmet, nuqs, theme, timezone, react-query, redux, `AppContext`         | store, query client, nuqs adapter, `AppContext` |
| `app/AppShell`          | antd config, router, cmd-K, notifications, the error modal              | router, the overlays beside the routes |
| `app/AppPageProviders`  | resource attributes, query builder, hotkeys, the layout, preferences    | the layout, a fixed query-builder context |

What stays with the app and never reaches a story: Sentry, posthog, `AppProvider`
(Storybook has no user, license or flags to fetch), `PrivateRoute` and the route
switch.

`tests/test-utils` mounts its own, smaller tree for jest and does not go through
them: the suite has ~20 files that mock `hooks/useDarkMode`,
`hooks/useNotifications` or `providers/cmdKProvider` down to a single export, so
the providers those modules also carry would come back `undefined`. A provider
added to the app therefore still needs adding in both places.

Storybook fills the seams with:

- `AppContext` from `tests/fixtures/appContextMock`, the same fixture the jest
  suite uses, so a story and a test see the same user, license and flags.
- A fresh react-query client and redux store per story: no cache or state bleed.
- `nuqs` on its testing adapter, so query-param state lives in memory and never
  touches the iframe URL.
- A clock frozen at the instant `.storybook/preview-head.html` names, so chart
  windows, `4 mins ago` labels and trial countdowns are the same in two builds
  of the same code. `new Date()` is that instant; `Date.now()` runs on from it,
  because elapsed-time code reads it — `lodash.debounce` compares two readings
  to decide its trailing call is due, and a frozen one leaves every debounced
  input in the app filtering nothing. `?storyClock=live` opts out.
- Theme from the toolbar (dark/light). `applyThemeBodyClass` puts `<body>` in the
  state the app gets from `index.html` plus `AppLayout`: `data-theme="default"`
  (every `@signozhq/design-tokens` semantic token is scoped to it, and without it
  `--l1-background` and friends resolve to nothing and the page renders
  unstyled) and the `darkMode`/`dark`/`lightMode` classes.

## The story runtime

`runtime/resolveStory.ts` is the one place that turns a story's parameters and
the controls panel's current values into everything the story runs on: the msw
handlers in resolution order, the provider config, the theme, the remount key,
and the module-level state to seed. The preview loader applies it before the
decorators run; the decorator reads the same result, memoised on the story and
its args.

Handlers resolve first-match-wins, in this order:

1. the story's own `parameters.msw.handlers`;
2. the page's control-driven handlers;
3. the global mocks' handlers (access);
4. `msw/appShellHandlers.ts`, the endpoints the shell hits on every route, and
   the ones whose jest fixture is too thin to show it doing its job;
5. `msw/queryBuilderHandlers.ts`, the query builder's fields and metrics;
6. `src/mocks-server/handlers.ts`, the jest handlers verbatim. An endpoint both
   runners need belongs here so jest gets it too;
7. a catch-all for `http://localhost/api/*` that logs and answers 501, so an
   endpoint nobody mocked fails loudly instead of hanging on a refused
   connection.

A handler that returns nothing hands the request to the next one in the list, so
a Storybook-level handler can cover the cases a jest fixture does not and leave
the ones it does.

The whole set is re-registered on every story render rather than handed to
`setupWorker` once. Editing a handler module then takes effect on the next
render; with the handlers baked in at worker creation, a long-lived dev server
kept answering with the set it started with, and endpoints added later showed up
as failed requests.

The handlers are declared against `http://localhost`, which is why
`constants/env` is mocked to that origin. msw intercepts before the request
leaves the page, so nothing reaches the network.

## Overrides

Per-story, through `parameters`:

```tsx
export const Elsewhere: Story = {
	parameters: {
		signoz: {
			route: '/home?relativeTime=1h',
			appContext: { featureFlags: [] },
			reduxState: { globalTime: { ... } },
			theme: 'light',
		},
		msw: {
			handlers: [
				rest.get('http://localhost/api/v2/rules', handleInternalServerError),
			],
		},
	},
};
```

`parameters.signoz` is typed by `SignozStoryConfig` in `src/storybook/types.ts`.
Who the story runs as is not in there. See [Access](#access).

Anything a page declares as a control belongs in `args`, not in `parameters`.

## The app shell

A page story always runs inside the real `AppLayout` (side nav, top nav,
banners). A page without its shell is not the page anyone sees. Ask for it once
on the meta so every story of that page inherits it:

```tsx
const meta = {
	title: 'Pages/Home',
	component: HomePage,
	...storyMocks(homeMocks, { route: ROUTES.HOME, layout: 'app' }),
} satisfies Meta<typeof HomePage>;
```

`layout: 'app'` mounts the story where the router mounts a page, inside
`AppPageProviders`, rather than in a decorator below the providers.

## Controls

A page declares what about its mocks is adjustable, and the controls panel drives
it. Every control is a knob on the response, not a prop on the component: turning
one re-registers the msw handlers and remounts the story with an empty query
cache, so the page fetches again and renders the new data.

```tsx
// src/pages/HomePage/stories/HomePage.stories.mocks.ts
export const homeMocks = defineStoryMocks({
	controls: {
		logsIngestion: toggleControl('Logs ingestion', { group: SIGNALS, value: true }),
		dashboards: countControl('Recent dashboards', { group: LISTS, value: 5, max: 8 }),
		welcomeChecklist: choiceControl<ChecklistVisibility>('Welcome checklist', {
			group: ONBOARDING,
			options: CHECKLIST_VISIBILITY,
			value: 'visible',
		}),
	},
	handlers: (values, response) => [
		rest.get(
			'http://localhost/api/v2/users/me/dashboards',
			response.json(() => recentDashboardsResponse(values.dashboards)),
		),
	],
});
```

```tsx
// src/pages/HomePage/stories/HomePage.stories.tsx
type HomeArgs = PageStoryArgs<typeof homeMocks>;

const pageStory = storyMocks(homeMocks, { route: ROUTES.HOME, layout: 'app' });

/**
 * The workspace landing page: ingestion state per signal, the welcome checklist
 * while a signal is missing, then the widgets over what the workspace has.
 *
 * Route: `/home`.
 */
const meta = {
	title: 'Pages/Home',
	component: HomePage,
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<HomeArgs>;

export const NoIngestion: StoryObj<HomeArgs> = {
	args: { logsIngestion: false, tracesIngestion: false, metricsIngestion: false },
};
```

The trailing `parameters` line is not decoration. `storyMocks` returns the mocks
under `parameters.signoz`, and the doc comment above `const meta` compiles to a
`parameters` property that the csf plugin appends **after** the spread, which
would overwrite it. Restating `parameters` as a literal gives the plugin
something to merge into, so both survive. A meta that skips it renders the page
against the global handlers alone, and `resolveStory` says so in the console
rather than leaving it to be guessed at.

`toggleControl`, `countControl`, `choiceControl` and `multiChoiceControl` build
the panel row and carry the value's type, so `values` inside `handlers` is typed
and a story's `args` are checked.

The hooks a mock module can answer, all optional. `handlers` answers the page's
endpoints; `config` returns the provider-level knobs no endpoint covers;
`responseState` says how the endpoints declared through `response` answer;
`effect` seeds module-level state no provider exposes, such as no-auth mode; and
`role` derives the legacy role, which only `authzMocks` does.

Endpoints declared through `response.json` follow the response state (`loaded`,
`loading` or `error`) which the `Data` control drives, so one declaration covers
all three. Endpoints the page cannot render without, such as ingestion detection
and preferences, take a plain msw resolver so they keep answering while the rest
of the page hangs or fails.

The mock modules every story carries are registered in `globals/index.ts`:
`appShellMocks` (app-wide banners, side nav state, `Data`) and `authzMocks`
(below). Adding one there publishes its controls and widens `PageStoryArgs` in
the same edit.

## Access

Permissions are the knob, not roles. `POST /api/v1/authz/check` is the single
gate the app reads: route guards, `AuthZGuard`, `AuthZButton` and `user.role` all
resolve through it, so the controls answer that endpoint and everything
downstream follows. `access/access.ts` is what decides:
`accessFor(preset, extra, revoked)` returns the permission set, whether a given
check is allowed, and the legacy role it derives.

- **Access**: `admin`, `editor`, `viewer`, `anonymous`, `grant-all`, `deny-all`,
  `custom`, `dev-tools`.
- **Permissions**: granted on top of the preset, as `relation:kind`
  (`read:logs`, `create:serviceaccount`, …); `custom` starts from nothing, so
  there the list is the whole grant. Generated from
  `lib/authz/hooks/useAuthZ/permissions.type.ts`, so a resource added to the
  catalogue shows up without touching Storybook. A selector-scoped check
  (`update` on `role:some-id`) matches the entry for its kind; the legacy
  `assignee:role:signoz-*` permissions are listed individually.
- **Revoked**: taken back off the preset and the grants above, from the same
  catalogue. This is how a story is a complete role missing one permission,
  which is what a page's `stories/authz/` file turns: `revoked:
  ['read:subscription']` reads as the page's `Default` minus that one check,
  and stays that as the catalogue grows.
- **Check state**: `loaded`, `loading` or `error`, the same forcing the AuthZ
  dev modal offers.

`user.role` comes from the same grant, derived the way `AppProvider` derives it,
so the legacy role, `hasEditPermission`, `routePermission` and
`componentPermission` all follow the same control and no story can set them to
something the check endpoint disagrees with. The runtime writes the result to
`<body data-signoz-story-role>`, and the provider tree writes what
`useAppContext()` actually yields to `<body data-signoz-context-role>`, so
whether the page is reading it is one glance away in the Elements panel.

Granting no legacy role at all (`deny-all`, or `custom` without one ticked)
derives `ANONYMOUS`, exactly as `AppProvider` does. The legacy checks are written
as `role !== VIEWER`, so an anonymous user passes them and sees *more* than a
viewer. That is the app's gap, faithfully reproduced: to see the viewer UI, grant
the viewer role. The role-named presets exist because those checks still exist;
when the roles go, delete the presets and the derivation. The permission list
stays.

For anything finer than a preset, the app's own dev tools are mounted in every
story: `⌘K` → **AuthZ DevTools** lists the permissions the page actually checked
and overrides them one by one (granted, denied, delayed, error). Set Access to
`dev-tools` first, because the other values reset the override store on render, so
a leftover override from a real dev session cannot answer for the controls panel.
Overrides only apply while `IS_DEV` is true, which means the dev server, not a
static build.

Adding or renaming a project-level control needs a tab reload: Vite hot-updates
`preview.tsx` without re-preparing the open stories, so the panel keeps the
controls, and the arg values, it was built with.

## Module mocks

Aliased for every story in `.storybook/main.ts`, the same way `jest.config.ts`
does it through `moduleNameMapper`. Each replacement is typed as the module it
stands in for, so an export added to the real module is a compile error here
rather than a story that fails at render:

| Module                | Replacement                        | Why                                        |
| --------------------- | ---------------------------------- | ------------------------------------------ |
| `store`               | `mocks/store.mock.ts`              | the singleton answers from the story's store |
| `api/common/logEvent` | `mocks/logEvent.mock.ts`           | analytics never leave the iframe           |
| `constants/env`       | `mocks/env.mock.ts`                | pins the API origin the handlers answer on |
| `@signozhq/ui/tooltip` | `mocks/tooltip.mock.tsx`          | the Tooltips control, see below             |

`store` is the redux singleton, not the provider. A story mounts its own store,
but around a dozen modules read `store.getState()` directly, and one of them,
`lib/getStartEndRangeTime`, is how every query decides the time range it asks
for. Without the alias those modules answer from a store no story seeded, so the
time picker shows one range and the data covers another.

Mocks use `fn()` from `storybook/test`, so a play function can assert on them:

```tsx
import logEvent from 'api/common/logEvent';

play: async () => {
	await expect(logEvent).toHaveBeenCalledWith('Homepage: Visited', {});
},
```

## Tooltips

**Hold tooltips open** is a project-level control, so every story has it. Turning
it on opens every tooltip the page renders and keeps it open, which is what makes
a page's tooltips one screenshot rather than one hover each.

Hovering cannot do this: it opens one tooltip at a time. While the control is
on, `mocks/tooltip.mock.tsx` wraps `Tooltip` in `ForceOpenProvider` from
`@signozhq/ui/testing`, which holds its popup open.

A tooltip the page already drives, such as `SpanHoverCard`, keeps its own state:
only the page knows what its popup is anchored to. A tooltip whose title is empty
is held open like any other. It renders no popup unless a nested tooltip, such as
a `Button`'s `disabledTooltip`, stacks its title into it.

What the control cannot reach is a tooltip that is not mounted: one inside a
closed drawer or modal, one in a row that renders its actions on hover, and
`TanStackHoverTooltip`, which renders its children bare until the row is
hovered. Those need a `play` that reaches the state first; the control then holds
open whatever it uncovered.

Every page whose tooltips are worth reviewing has a `Tooltips` story, so the
state can be linked to and snapshotted rather than reproduced by hand:

```tsx
/** Every tooltip on the page, held open. */
export const Tooltips: Story = {
	args: { tooltipsOpen: true },
};
```

A page whose interesting tooltips only exist in a drawer, a modal or a hovered
row gets the `play` that opens that surface first, and `tags: ['play']` on the
meta. Where the page's own fixture is too tame to show a tooltip growing, the
story turns the control that lengthens it rather than a story-only prop.

## Navigation

A story renders one page, so leaving that page would unmount it.
`navigation/pageScope.ts` holds the rule, `navigation/containment.ts` creates the
story's memory data router and guards its `navigate`, which every navigation in
the app reaches, and the two tell a navigation apart by pathname:

- **Same page**: a query-param or hash change, which is how tabs, filters,
  pagination and time ranges are driven. It is applied, and the page re-renders
  the way it does in the app. Anchors are covered too: an in-page `<a href="?tab=x">`
  or `<Link to="/home?tab=x">` is intercepted and pushed onto the story's router
  rather than followed, which would navigate the iframe out of the story.
- **Another page**: a different pathname, an off-site href, `window.open` (what
  `useSafeNavigate({ newTab })` calls) or a relative `navigate(-1)`, which carries
  no target to compare against. It is swallowed and reported to
  `NavigationBlockedOverlay`, which lists what was attempted. Nothing is silently
  dropped.

The story's search is mirrored onto the iframe's URL, keeping the preview's own
params (`id`, `viewMode`, `args`, `globals`). Much of the app reads
`window.location.search` rather than the router, which is how every writer that
builds a target on top of the current params reads them, and in a story that
read would otherwise answer with the preview's query and nothing the page put
there. Two writers would then publish over each other forever: the query builder
dropping the time range, the time range dropping the query builder. Whatever the
app hands back is stripped of the preview's params again on the way in, so the
story's history stays the page's own URL.

`nuqs` is the one gap: it runs on its testing adapter and keeps its own copy of
the query string, seeded from the story's `route`. A page that writes params
through both `useQueryState` and `history.push({ search })` sees the two diverge
inside a story; a page that stays on one mechanism does not.

## Adding a component story

A component story covers a piece several pages share, or a concern that no single
page owns. It differs from a page story in three ways:

1. **Bound the canvas.** `preview.tsx` lays every story out `fullscreen`, which
   is what a page wants and what leaves a select stretched across 1440px. Give
   the meta `decorators: [withCanvas({ maxWidth: 400 })]`
   (`storybook/decorators/withCanvas`) with the slot the app actually gives the
   component: `QuickFilters` gets the explorers' 260px rail, a table gets the
   height it scrolls in. A component that portals out of the canvas, such as
   `FieldsSelector`, needs no decorator.
2. **Drive the component, not a route.** Props come from `args`, not from
   `storyMocks`; a component that still calls an endpoint declares
   `parameters.msw` handlers of its own. `layout: 'app'` is for pages only.
3. **Fix the first-run state.** A component that reads localStorage shows its
   announcement or its onboarding tooltip in every story, on top of the thing the
   story is about. Set the key from a `beforeEach` on the meta and keep one story
   that clears it.

A concern rather than a component — how feedback stacks, what sits above what,
every tooltip a surface renders — goes under `storybook/foundations/` as a
fixture plus its story file, since there is no single app component to point at.

## Adding a page story

The `signoz-page-story` skill in `.claude/skills/` carries this as a workflow:
mapping the page, deriving its controls, and the checks a story has to pass.

1. Point the story at the page component under `src/pages/<Page>`. Title it
   `Pages/<Area>/<Page>` per [The sidebar](#the-sidebar), tag it, add its entry
   to the `storySort.order` literal in `.storybook/preview.tsx`, and give the
   meta a doc comment: what the page is, then its route.
2. Keep every story file under `src/pages/<Page>/stories/`: the story, the
   page's mocks in `<Page>.stories.mocks.ts`, and its payload builders under
   `stories/__story_mockdata__/`. Spread `storyMocks(<page>Mocks, { route })`
   into the meta.
3. Pass `layout: 'app'` in the same config, so the page renders inside
   `AppLayout` where a route puts it.
4. Give the default story every widget populated. A page story earns its keep by
   showing what the page looks like with data, not with empty states. Every story
   export gets a doc comment saying what that state shows: it is the row the Docs
   page renders for it.
5. Run it and watch the console: an msw warning or a `[storybook] no msw handler`
   line is an endpoint the page hits that no handler covers yet.
6. Reach for a control before a story. A variant earns a story only when it is
   worth linking to; anything else is a control someone can turn.

A page that is a tab strip over several routes, such as
`src/pages/LogsModulePage`, gets one story file per tab, each in its own
`stories/` folder under the module page
(`LogsModulePage/Pipelines/stories/Pipelines.stories.tsx`) with its own mocks and
`__story_mockdata__/`. All of them render the module page, so the tab strip is
there; the `route` its mocks return is what decides which tab is open. Builders
more than one tab needs stay in the module page's own
`stories/__story_mockdata__/`, which a tab reaches as
`../../stories/__story_mockdata__/<page>`.

A state that only a click reaches, such as a drawer or a modal a page holds in
component state, is a story with a `play` function rather than a control. Use
`userEvent` and the queries from `storybook/test`, take the first of a repeated
row action, and wait on the state's own text. The page fetches before it renders
a row, so the finder needs a timeout past the 1s default.

Wait on a `danger` toast with `findToastText` (or `getToastText` inside
`waitFor`) from `play/toastText`, never a bare `findByText`. The toast is
announced through a visually hidden copy of its text, so a bare query finds two
elements.

Hover a `Typography` with `textOverflow="ellipsis"`, whose tooltip shows only
while the text is cut, with `hoverTruncatableText` from `play/truncatedText`,
never a bare `userEvent.hover`. It waits until the text is measured, then checks
for one tooltip with the full text while it is cut and none while it fits.

`hoverTruncated` in the same file is deprecated. It exists only for NewSelect's
`TruncatedTooltip`, which measures on hover, so the static build, with no `act`,
opens nothing during the first hover. It goes away with that component.

The play is a named function in `stories/__story_mockdata__/<page>.play.ts`,
collapsed for review with the other AI-owned files, and the story file only names
it. Branch each check on the args it reads, so every control value the page
supports passes. A story file that still holds play bodies moves them there the
first time it is edited.

A *sequence* of those states, such as the steps of a wizard or the pages of a
questionnaire, is still a control. Declare the steps in the page's mocks and walk
them from a `play` on the meta, so every story of the page inherits the walk and
only sets `args`:

```tsx
// stories/__story_mockdata__/<page>.play.ts
export async function walkToStep({
	mount,
	args,
	canvasElement,
}: {
	mount: () => Promise<unknown>;
	args: { step: WizardStep };
	canvasElement: HTMLElement;
}): Promise<void> {
	await mount();
	await advanceToStep(canvasElement, args.step);
}

// <Page>.stories.tsx, on the meta
play: walkToStep,
```

Destructuring `mount` is what makes the panel row work. Storybook replays a play
function on an arg change only for a story whose play asks to be remounted;
without it the story re-renders the tree the previous walk left behind and the
control looks dead. The endpoint that settles a transition between two steps then
needs a plain resolver rather than `response.json`, or the Data control on
`loading` strands the walk halfway.

## Screenshots

To check what a CSS or component change does before Chromatic runs on the PR,
use [sbshot](https://github.com/SigNoz/sbshot). It shoots the stories, diffs two
runs the way Chromatic does, and opens a viewer on the changes. From `frontend/`:

```bash
sbshot capture . --name-run before --title Pages/ --theme dark,light
# make the change
sbshot capture . --name-run after --title Pages/ --theme dark,light
sbshot diff before after --ui
```

Output goes to `.sbshot/`, which is gitignored.
