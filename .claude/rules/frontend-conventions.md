---
paths:
  - "frontend/src/**/*.ts"
  - "frontend/src/**/*.tsx"
  - "frontend/src/**/*.scss"
---

# Frontend conventions

What reviewers ask for on PR after PR. File layout and library choices live in [`frontend/AGENTS.md`](../../frontend/AGENTS.md).

- **Reuse before writing.** Search `src/` for a hook, component or helper that already does it. A second copy is a finding: extract one shared version and pass in what differs. A bug in a shared helper is fixed in the helper, not worked around at the call site.
- **No escape hatches in types.** No `any`, no `as` or `as unknown as`; fix the type the cast hides. Only `as const` and the typed mock in [`frontend-tests`](frontend-tests.md) are allowed. A request's error is `APIError`. When `src/api/generated` has the enum, key or DTO, use it instead of a string literal or a hand-written type.
- **Hook types are `Use<Hook>Args` and `Use<Hook>Return`**, in the feature's `types.ts`, so callers and tests import them instead of `ReturnType`.
- **Stable references for props.** A function passed as a prop goes through `useCallback`. No inline `style` objects: use a class. Hook deps list the fields read (`root?.kind`), never `JSON.stringify` of an object.
- **Group props that travel together.** Values that only make sense as a set are passed as one object, so adding one touches one prop. Props valid only in combination are a union, not separate optionals.
- **Let the compiler catch a new case.** A map keyed by an enum or union is `Record<Key, Value>`, so a new member fails to compile.
- **Required means required.** A prop every caller passes is required, and a field the type guarantees gets no `?.` or `??`. A generated field that is optional only because the backend schema lacks `required` is fixed in the schema.
- **One name per concept.** A value that already has a name in a sibling hook or prop keeps it (`sendQuery`, `selectedContexts`). Booleans start with `is`, `has` or `should`. Names used side by side say how they differ: `debouncedSearchText` and `answeredSearchText`, not `searchValue` and `searchText`.
- **Name a value once.** A literal used more than once becomes a constant. A value used once stays inline, with no constants file for it.
- **No `:global` to style a shared component.** Use its props, CSS variables and class hooks (`className`, `getRowClassName`), never its DOM. `@signozhq/ui` components are stricter: see `frontend/AGENTS.md`. An exception needs a `stylelint-disable` with its reason.
- **Stay in scope.** Don't change a shared component, or one another team owns, for a single consumer. When a change alters shared behaviour, say so in the PR. Revert edits the change doesn't need.
