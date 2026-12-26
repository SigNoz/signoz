import ROUTES from 'constants/routes';
import { snapshot } from 'container/AIAssistant/pageContext/store/__tests__/pageContextTestUtils';
import { render } from 'tests/test-utils';

import ErrorDetails from '../index';

const EXCEPTION_EVENT = {
	errorId: 'fb0f1f6e8a9c4f0f8d3f1a2b3c4d5e6f',
	exceptionType: 'TimeoutError',
	exceptionStacktrace: 'at charge (payments.ts:42)',
	exceptionEscaped: 'false',
	exceptionMessage: 'card 4242 timed out',
	timestamp: '2026-12-01T10:00:00.123456789Z',
	spanID: 'b7ad6b7169203331',
	traceID: '0af7651916cd43dd8448eb211c80319c',
	serviceName: 'checkout',
	groupID: '511b9c91a92b9c5166ecb77235f5743b',
};

describe('ErrorDetails — assistant context', () => {
	it('sends the exception and the span it was recorded on, without its message or stack trace', () => {
		render(<ErrorDetails idPayload={EXCEPTION_EVENT} />, undefined, {
			initialRoute: ROUTES.ERROR_DETAIL,
		});

		const { root, state, activePaths } = snapshot();
		expect({ root, state, activePaths }).toStrictEqual({
			root: {
				kind: 'exception',
				resourceId: EXCEPTION_EVENT.groupID,
				resourceName: 'TimeoutError',
			},
			state: { settings: [{ name: 'service_name', value: 'checkout' }] },
			activePaths: [
				{
					focused: true,
					nodes: [
						{
							target: { kind: 'trace', resourceId: EXCEPTION_EVENT.traceID },
						},
						{
							target: { kind: 'span', resourceId: EXCEPTION_EVENT.spanID },
							state: {
								time: {
									mode: 'instant',
									atMs: Date.UTC(2026, 11, 1, 10, 0, 0, 123),
								},
							},
						},
					],
				},
			],
		});
	});
});
