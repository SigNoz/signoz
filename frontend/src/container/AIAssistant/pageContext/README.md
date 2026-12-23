# Noz page context (V2)

What the assistant knows about the screen when the user presses Send.

## Pieces

| Piece | Role |
|---|---|
| `useAssistantContext` | The one hook a screen calls. |
| `store/usePageContextStore` | Holds each mounted owner's getter; `snapshotAssistantContext` reads them on Send. |
| `store/useAssistantPageStore` | Live values the chips and surface need: the open tab and live mode. |
| `utils/buildPageContext` | Merges every owner's part into one `PageContextDTO` within the backend's rules and limits. |
| `utils/routeSurfaces` | Maps the route, and for some routes the URL, to a backend surface; `null` sends no page. |

## `useAssistantContext`

```ts
useAssistantContext({ root, state, path, focused, tab, isLiveMode });
```

| Field | Read | Meaning |
|---|---|---|
| `root` | on Send | What the screen is about: a dashboard, an alert, a service. |
| `state` | on Send | Page state: time, variables, settings, data views. |
| `path` | on Send | One opened thing below `root`, outermost first (a panel, a drawer). |
| `focused` | live | The user is working in this owner's path. |
| `tab` | live | The open tab's key, in `snake_case`. |
| `isLiveMode` | live | Logs are streaming; the surface becomes `log.live`. |

`state` and `path` are functions and run only on Send, so screens never re-render for context. Per-page hooks (`useDashboardAssistantContext`, `useExplorerAssistantContext`) only map their data into this one hook.

## Rules

- View keys, target kinds and setting names are ours to add, in `snake_case`; reuse a `Known*DTO` value when one fits.
- `buildPageContext` drops anything the backend would reject instead of cutting it; one invalid field cuts the page to `surface` and `root`.
- A getter or part that fails is reported to Sentry and left out; the message still sends.
- The focused owner wins `root`, else the last owner to register; the newest tab and live-mode owners win. When an owner unmounts, the previous one takes over.
