---
paths:
  - "frontend/src/**/*.scss"
---

# Frontend styles

Write CSS Modules by the checklist in [`frontend/docs/css-modules-guide.md`](../../frontend/docs/css-modules-guide.md). What reviewers still flag most:

- **Use a component before styling one.** Text is `Typography` with its `color` and `size` props. A status label is `Badge` and a box is `Card`, all from `@signozhq/ui`. A new class that styles text, a badge or a card usually means one of these was missed.
- **Every color, font and size is a token.** Semantic colors (`--l2-foreground`, `--l2-border`, `--callout-warning-icon`), never a palette token, hex or `rgba`. Fonts through the text style tokens (`--code-base-400-font-family` for code). A value with no token (a new color, `10px`, `uppercase`) needs a source: say in the PR where it came from, and check it in light and dark.
- **No antd or library classes** (`.ant-*`, `.lucide-*`) when the component's props or a `@signozhq/ui` equivalent can do the job. The guide's `:global` escape is the last resort.
- **No dead rules.** Remove a rule the next one overrides, and a class no component uses.
