import {
	type CreateMessageRequestV2DTO,
	KnownAssistantSurfaceDTO,
} from '@signozhq/noz-client';
import { setAIBackendUrl } from 'api/AIAPIInstance';
import { rest, server } from 'mocks-server/server';

import {
	getEmptyStateChips,
	sendMessage,
	type SSEEvent,
	streamEvents,
} from '../chat';

const NOZ_URL = 'http://noz.test';

beforeAll(() => setAIBackendUrl(NOZ_URL));
afterAll(() => setAIBackendUrl(null));

describe('ai-assistant chat API — V2', () => {
	it('asks chips for the surface with each selected tab as its own param, in order', async () => {
		let search = '';
		server.use(
			rest.get(
				`${NOZ_URL}/api/v2/assistant/empty-state/chips`,
				(req, res, ctx) => {
					search = req.url.search;
					return res(ctx.json({ chips: [] }));
				},
			),
		);

		await getEmptyStateChips({
			surface: KnownAssistantSurfaceDTO.tracedetail,
			activeViewPath: ['thread', 'formatted'],
		});

		expect(search).toBe(
			'?surface=trace.detail&active_view_path=thread&active_view_path=formatted',
		);
	});

	it('posts the V2 message body to the V2 thread', async () => {
		const body: CreateMessageRequestV2DTO = {
			content: 'Why is p99 up?',
			timeContext: { capturedAtMs: 1795948200000, timeZone: 'Asia/Kolkata' },
			context: {
				page: { surface: 'dashboard.detail' },
				mentions: [{ kind: 'service', resourceId: 'cart', resourceName: 'cart' }],
			},
		};
		let posted: unknown;
		server.use(
			rest.post(
				`${NOZ_URL}/api/v2/assistant/threads/t1/messages`,
				async (req, res, ctx) => {
					posted = await req.json();
					return res(ctx.json({ executionId: 'e1' }));
				},
			),
		);

		await expect(sendMessage('t1', body)).resolves.toBe('e1');
		expect(posted).toStrictEqual(body);
	});

	it.each(['\n', '\r\n', '\r'])(
		'streams events incrementally with %j line endings split across chunks',
		async (lineEnding) => {
			const message: SSEEvent = {
				type: 'message',
				executionId: 'e1',
				messageId: 'm1',
				delta: 'αβ🧪',
			};
			const done: SSEEvent = {
				type: 'done',
				executionId: 'e1',
				tokenInput: 1,
				tokenOutput: 2,
				latencyMs: 3,
			};
			const wire = [message, done]
				.map((event) => `data: ${JSON.stringify(event)}${lineEnding}${lineEnding}`)
				.join('');
			const chunks = Array.from(new TextEncoder().encode(wire), (byte) =>
				Uint8Array.of(byte),
			);
			let index = 0;
			const reader = {
				read: jest.fn(async () =>
					index < chunks.length
						? { done: false, value: chunks[index++] }
						: { done: true },
				),
				releaseLock: jest.fn(),
			};
			const originalFetch = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
			// JSDOM does not provide fetch in all environments.
			Object.defineProperty(globalThis, 'fetch', {
				configurable: true,
				writable: true,
				value: jest.fn().mockResolvedValue({
					ok: true,
					status: 200,
					body: { getReader: () => reader },
				}),
			});
			try {
				const stream = streamEvents('e1');
				await expect(stream.next()).resolves.toStrictEqual({
					value: message,
					done: false,
				});
				expect(reader.read.mock.calls.length).toBeLessThan(chunks.length);
				await expect(stream.next()).resolves.toStrictEqual({
					value: done,
					done: false,
				});
				await expect(stream.next()).resolves.toMatchObject({ done: true });
				expect(reader.releaseLock).toHaveBeenCalledTimes(1);
			} finally {
				if (originalFetch) {
					Object.defineProperty(globalThis, 'fetch', originalFetch);
				} else {
					Reflect.deleteProperty(globalThis, 'fetch');
				}
			}
		},
	);
});
