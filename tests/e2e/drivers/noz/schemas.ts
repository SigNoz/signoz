/** The AI service contract; `SSEEvent` adds the `type` discriminator the package's event DTOs leave loose. */
export type * from '@signozhq/noz-client';
export type { SSEEvent } from '../../../../frontend/src/api/ai-assistant/sseEvent';
export type { ThreadInputsResponse } from '../../../../frontend/src/api/ai-assistant/threadInputs.types';
