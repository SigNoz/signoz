---
paths:
  - "pkg/types/aiobservabilitytypes/**"
  - "pkg/telemetryschema/aitelemetryschema/**"
  - "pkg/statementbuilder/aistatementbuilder/**"
  - "pkg/types/llmpricingruletypes/**"
  - "pkg/modules/llmpricingrule/**"
  - "pkg/modules/spanmapper/**"
  - "pkg/modules/tracedetail/**"
  - "pkg/types/spantypes/**"
  - "frontend/src/container/LLMObservability/**"
  - "frontend/src/pages/LLMObservability/**"
  - "frontend/src/pages/TraceDetailsV3/**"
  - "tests/integration/tests/querierai/**"
  - "tests/integration/tests/tracedetail/**"
  - "tests/e2e/tests/llm-o11y/**"
---

# AI observability glossary

The names for AI observability concepts, so code and instructions use them without redefining them: in field names, descriptions, column aliases, UI text and tests. They match the AI explorer's per-trace fields, `TraceAggregateFields` in `pkg/telemetryschema/aitelemetryschema/const.go`.

- **LLM call**: a span with `gen_ai.request.model`. Its count is `llm_call_count`, or `llmCallCount` in a camelCase response.
- **Tool call**: a span with `gen_ai.tool.name`. Its count is `tool_call_count`, or `toolCallCount`.
- **gen_ai span**: a span with any of `GenAISpanGateKeys`: an LLM call, a tool call or an agent span.
- **Review check.** "model call", `modelCall` or `model_call` in a name, a description or UI text is a finding: it is an LLM call.
