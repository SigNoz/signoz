---
paths:
  - "**/*.go"
---

# Contribution guidelines

- When making Go changes, always ensure they follow the contributing guildelines in [`docs/contributing/go/`](../../docs/contributing/go/).
- Look for existing patterns in the codebase for any change before implementing the changes.
- When a change affects externally observable behavior, including API responses or error handling, add or extend the relevant [integration tests](../../docs/contributing/tests/integration.md#when-to-write-integration-tests).
- Any ClickHouse identifier or literal built from a name or a value goes through `pkg/clickhousesql`; compiled sqlbuilder text is wrapped with `sqlbuilder.Escape` once. See [`docs/contributing/go/clickhousesql.md`](../../docs/contributing/go/clickhousesql.md).
- If any API contract is modified, generate the OpenAPI specs with `make gen-openapi-specs`.
- Always keep the OpenAPI spec generated in a separate commit, so the whole commit can be dropped in case of conflicts during merge. Do not try to resolve conflict in generated files, instead just generate them again.
- Avoid breaking function calls unncessarily into multilines for couple of arguments.
- Try to keep most computational only logic in types package itself related to a domain type, use modules as the orchestraction layer cordinating different layers and all db queries in store layer. Check the serviceaccount modules for inspiration when confused.
- When defining types, keep the structure of file to have any constants and variables first, then exported types and exported methods and then finally the unexported types and methods.
- Never import types or other modules in migration files, duplicate the required type or method to keep migration free from changes.
- **Separate logical steps with a blank line.** Inside a function, put a blank line between distinct phases: guard clauses, setup, the main work, and a non-trivial return. Keep tightly related lines together, such as a loop body or field assignments on one struct. A function usually reads as 2–4 blocks, not one dense block.
- Always run the gofmt tool for formating beforing commiting any changes.
- **Never copy through a pointer dereference** (`copied := *original`). It copies only the top level: pointer, slice and map fields stay shared, so changing the copy can change the original. Use the type's `Copy()` when it has one (`QueryBuilderFormula.Copy`); otherwise create a new struct literal from the fields you need. A `Copy()` itself may dereference, as long as it then replaces every pointer, slice and map field.
- **Build a domain type through its constructor.** Call `New<Type>(...)` (`telemetrytypes.NewGettableFieldKeys(keys, complete)`), not a struct literal, outside the package that defines the type. If the type has no constructor, add one next to it in the types package.
