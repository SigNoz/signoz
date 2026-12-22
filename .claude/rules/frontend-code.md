---
paths:
  - "frontend/src/**/*.ts"
  - "frontend/src/**/*.tsx"
---

# Frontend code

What frontend reviewers flag most, so it is fixed before review. File layout, `@signozhq/ui`, React Query and test IDs are in [`frontend/AGENTS.md`](../../frontend/AGENTS.md), state in [frontend state](frontend-state.md).

## Types

- **No casts.** No `as` (`as const` is fine), `as unknown as`, `as never`, `any`, `!` or `@ts-expect-error`, in tests too. Fix the type where it comes from: type the function, narrow the value, or extend the mock or fixture builder.
- **Required when it is always there.** No `?`, `?.`, `??`, `|| ''` or `|| []` on a value that can't be missing, and no branch for a state that can't happen. When a generated type marks a field optional that the API always sends, the fix is `required:"true"` on the Go field, in its own PR for the backend owners, not a fallback.
- **Types come from `src/api/generated`.** Use its DTOs and enums. Derive a narrower type with `Pick`, `Omit` or indexed access (`DashboardtypesPanelSpecDTO['queries']`), so a backend change breaks the build. Never write a copy by hand.
- **Let the type rule out wrong states.** A union on a `kind` or `state` field instead of several optional fields. An enum instead of string or number literals. `Record<SomeEnum, T>` instead of `Partial`, so a new member fails the build until it is handled. One of `null` or `undefined` for "nothing", not both.
- **Errors are `APIError`** (`types/api/error`). Never swallow one: a `catch` or fallback that hides a failure rethrows it or reports it to Sentry.

## Names

- **Hook types are `UseXArgs` and `UseXReturn`**, in the folder's `types.ts`.
- **A boolean reads as a yes or no question:** `isOpen`, `hasTooManyAxes`, `shouldPinOnClick`. That holds for locals, state and functions that return one. A prop that turns something on is `showX`, never `hideX` or `disableX`.
- **A name says what the value is.** No abbreviations (`idx`, `btn`, `cfg`). A function that returns a condition is `getBlankCondition`, not `isBlankCondition`, which reads like a boolean. A number carries its unit: `thresholdMs`, `STACKED_AXIS_MARGIN_PX`.
- **One name per thing.** The same concept gets the same name in every file, and across the PRs of a stack. A new file or function matches its siblings in the folder.

## Reuse

- **Search before you write.** Before adding a helper, hook, constant, type or component, `git grep` for one that already does it: time and unit conversion (`NANO_SECOND_MULTIPLIER`), relative time, URL building, list filters, reading a log body ([log body](log-body.md)). Use it. When it sits in another feature, move it somewhere shared and use it from both.
- **Nothing twice.** Logic repeated in the change becomes one function, hook or component. A literal used twice, or a number whose meaning isn't obvious, becomes a named constant in `constants.ts`.
- **Query keys** come from the generated `getGet…QueryKey` functions or `REACT_QUERY_KEY`, never a raw string array.

## React and hooks

- **Stable props.** A function passed as a prop is a `useCallback`. Never pass an inline `style` object: use a CSS Modules class, or memoize it. In a list, pass one handler that takes the row, not a new function per row.
- **No `useEffect` that syncs state.** Derive the value during render, set it in the handler that causes the change, or move it to the store both sides read. An effect is for talking to something outside React.
- **Precise deps.** List the fields an effect or memo reads (`root?.kind`), never a whole object or `JSON.stringify(...)`.
- **Memo only what needs it.** No `useMemo` for a string or number. A stable instance is `useState(createStore)`, not `useMemo`.
- **The hook owns its work.** A hook takes `enabled`, not the reason it is off. Setup every caller repeats moves into the hook. No JSX built in a hook. A hook only one component uses lives next to it.

## Changing what exists

- **Check every caller.** Before changing a shared function, component, hook or style, find all its callers (other panel kinds, signals, v1 panels, other pages) and say in the PR what changes for them. A fix only one caller needs stays in that caller.
- **Leave nothing unused.** Remove the exports, types, props, hooks, CSS classes and mocks the change leaves unused. Export only what another file imports, and import from the source, never through a re-export.
- **Disable lint on the line**, never for a whole file. An override in `.oxlintrc.json` names the files that need it, not their folder.
- **Nothing left for later without a ticket.** A TODO names its owner and links its issue.
- **Decide every state a user can reach**, and say in the PR what each shows: no permission ([authz](authz.md)), a reload or a direct link, loading, an error, and 0 against no data (`-`). Prefer disabled with a reason over hidden.
