# Audit Logs

Explorer for audit events at `/audit-logs`, admins only. It queries `signal: logs` with `source: audit` through `/api/v5/query_range`.

- `index.tsx`: the page (quick filters, query bar, list, details drawer).
- `components/`: query bar, order by, options menu, results, details drawer and cells.
- `hooks/`: the paged query, columns, and the active-log detail.
- `store/`: persisted display options (format, font size, max lines, filters panel).
- `types.ts`, `utils.ts`, `constants.ts`: audit log types, field getters, export columns.

The Raw and Default formats reuse `RawLogView` and `ListLogView`, and the drawer reuses the log detail navigation.
