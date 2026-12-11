---
paths:
  - "**/*.go"
  - "frontend/src/**/*.ts"
  - "frontend/src/**/*.tsx"
---

# Authz

No feature ships without fine-grained authz (OpenFGA). Every new route, page and gated action checks a registered resource and verb. Reviewers treat a missing check, or a new use of a deprecated gate, as blocking.

## Deprecated

These check a role, not a resource, so custom roles and per-object grants never apply. Existing call sites stay until migrated; never add one or extend their lists.

| Layer | Deprecated |
|---|---|
| Backend | `ViewAccess`, `EditAccess`, `AdminAccess` in `pkg/http/middleware/authz.go` |
| Frontend | `componentPermission`, `useComponentPermission` (`src/utils/permission/index.ts`) |
| Frontend | Gating on `user.role` / `USER_ROLES` |

## Backend

- Wire every route with `CheckResources` + `WithResourceDefs` + scoped `SecuritySchemes`: [`docs/contributing/go/authz.md`](../../docs/contributing/go/authz.md).
- Resource not registered? Register it with the `authz-configurator` skill. Never fall back to a role gate.
- `OpenAccess` only when there is nothing to protect, never as a placeholder.

## Frontend

- Gate with `lib/authz`: [`frontend/src/lib/authz/README.md`](../../frontend/src/lib/authz/README.md). Check exactly what the backend route's `ResourceDef` checks.
- Resource missing from `permissions.type.ts`: add it to `allowedResources` in `cmd/authz.go` and run `generate authz`.
- New route: `routePermission` entry `['ADMIN', 'EDITOR', 'VIEWER']`, key in `routeWithInitialAuthZSupport`, page wrapped in `withAuthZPage`.
