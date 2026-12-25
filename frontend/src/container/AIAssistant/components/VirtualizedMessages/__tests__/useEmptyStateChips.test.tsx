import { useIsFetching } from '@tanstack/react-query';
import * as Sentry from '@sentry/react';
import { ErrorCodeDTO, type ChipDTO } from '@signozhq/noz-client';
import { setAIBackendUrl } from 'api/AIAPIInstance';
import { createErrorResponse, rest, server } from 'mocks-server/server';
import { holdResponse } from 'tests/holdResponse';
import {
	AllTheProviders,
	renderHook,
	type RenderHookResult,
	waitFor,
} from 'tests/test-utils';

import { useAssistantContext } from '../../../pageContext/hooks/useAssistantContext';
import { useEmptyStateChips } from '../useEmptyStateChips';

jest.mock('@sentry/react', () => ({
	...jest.requireActual('@sentry/react'),
	captureException: jest.fn(),
}));

const mockCaptureException = jest.mocked(Sentry.captureException);

const NOZ_URL = 'http://noz.test';

interface TabProps {
	tab: string;
}

type ChipsHook = RenderHookResult<
	ReturnType<typeof useEmptyStateChips> & { fetching: number },
	TabProps
>;

/** Answers with one chip naming the surface and tab it was asked for. */
function serveChips(slowTab?: string): { release: () => void } {
	const { held, release } = holdResponse();
	server.use(
		rest.get(
			`${NOZ_URL}/api/v2/assistant/empty-state/chips`,
			async (req, res, ctx) => {
				const tab = req.url.searchParams.getAll('active_view_path').join('/');
				if (tab === slowTab) {
					await held;
				}
				const chips: ChipDTO[] = [
					{ id: tab, text: `${req.url.searchParams.get('surface')} ${tab}` },
				];
				return res(ctx.json({ chips }));
			},
		),
	);
	return { release };
}

function renderOnTraceTab(tab: string): ChipsHook {
	return renderHook(
		(props: TabProps) => {
			useAssistantContext({ tab: props.tab });
			return { ...useEmptyStateChips(true), fetching: useIsFetching() };
		},
		{
			initialProps: { tab },
			wrapper: ({ children }): JSX.Element => (
				<AllTheProviders initialRoute="/trace/abc">{children}</AllTheProviders>
			),
		},
	);
}

function chipFor(tab: string): ChipDTO[] {
	return [{ id: tab, text: `trace.detail ${tab}` }];
}

beforeAll(() => setAIBackendUrl(NOZ_URL));
afterAll(() => setAIBackendUrl(null));

describe('useEmptyStateChips', () => {
	it('asks for the tab a deep link opens on', async () => {
		serveChips();
		const { result } = renderOnTraceTab('thread');

		await waitFor(() =>
			expect(result.current.chips).toStrictEqual(chipFor('thread')),
		);
	});

	it("shows a tab's chips again after going back to it", async () => {
		serveChips();
		const { result, rerender } = renderOnTraceTab('thread');
		await waitFor(() =>
			expect(result.current.chips).toStrictEqual(chipFor('thread')),
		);

		rerender({ tab: 'flamegraph' });
		await waitFor(() =>
			expect(result.current.chips).toStrictEqual(chipFor('flamegraph')),
		);
		rerender({ tab: 'thread' });

		expect(result.current.chips).toStrictEqual(chipFor('thread'));
	});

	it('ignores a slow answer for the previous tab', async () => {
		const { release } = serveChips('thread');
		const { result, rerender } = renderOnTraceTab('thread');

		rerender({ tab: 'flamegraph' });
		await waitFor(() =>
			expect(result.current.chips).toStrictEqual(chipFor('flamegraph')),
		);
		release();
		await waitFor(() => expect(result.current.fetching).toBe(0));

		expect(result.current.chips).toStrictEqual(chipFor('flamegraph'));
	});

	it('reports a failed chips request', async () => {
		jest.spyOn(console, 'error').mockImplementation(() => {});
		server.use(
			rest.get(
				`${NOZ_URL}/api/v2/assistant/empty-state/chips`,
				createErrorResponse(500, ErrorCodeDTO.internal_error, 'boom'),
			),
		);
		renderOnTraceTab('thread');

		await waitFor(() =>
			expect(mockCaptureException).toHaveBeenCalledWith(expect.any(Error), {
				tags: { feature: 'noz', operation: 'getEmptyStateChips' },
			}),
		);
	});
});
