import type { ChipDTO } from '@signozhq/noz-client';
import { setAIBackendUrl } from 'api/AIAPIInstance';
import { rest, server } from 'mocks-server/server';
import {
	act,
	AllTheProviders,
	renderHook,
	type RenderHookResult,
	waitFor,
} from 'tests/test-utils';

import { useAssistantActiveView } from '../../../pageContext/hooks/useAssistantActiveView';
import { useEmptyStateChips } from '../useEmptyStateChips';

const NOZ_URL = 'http://noz.test';

interface TabProps {
	tab: string;
}

type ChipsHook = RenderHookResult<
	ReturnType<typeof useEmptyStateChips>,
	TabProps
>;

/** Answers with one chip naming the surface and tab it was asked for. */
function serveChips(slowTab?: string): { release: () => void } {
	let release = (): void => {};
	const held = new Promise<void>((resolve) => {
		release = resolve;
	});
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
	return { release: (): void => release() };
}

/** The trace page publishes its tab, as the real tab owner does. */
function renderOnTraceTab(tab: string): ChipsHook {
	return renderHook(
		(props: TabProps) => {
			useAssistantActiveView(props.tab);
			return useEmptyStateChips(true);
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
		await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

		expect(result.current.chips).toStrictEqual(chipFor('flamegraph'));
	});
});
