import { useIsFetching } from 'react-query';
import * as Sentry from '@sentry/react';
import {
	ErrorCodeDTO,
	type ChipDTO,
	KnownContextTargetKindDTO,
} from '@signozhq/noz-client';
import { getGetRuleByIDQueryKey } from 'api/generated/services/rules';
import { RuletypesAlertStateDTO } from 'api/generated/services/sigNoz.schemas';
import ROUTES from 'constants/routes';
import { alertRulesFixture } from 'mocks-server/__mockdata__/alert_rules';
import { useAlertDetailsAssistantContext } from 'pages/AlertDetails/useAlertDetailsAssistantContext';
import { setAIBackendUrl } from 'api/AIAPIInstance';
import { createErrorResponse, rest, server } from 'mocks-server/server';
import { holdResponse } from 'tests/holdResponse';
import {
	act,
	AllTheProviders,
	queryClient,
	renderHook,
	type RenderHookResult,
	waitFor,
} from 'tests/test-utils';

import { usePageContext } from '../../../ConversationView/usePageContext';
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
			useAssistantContext({
				root: { kind: KnownContextTargetKindDTO.trace, resourceId: 'abc' },
				tab: props.tab,
			});
			const { page } = usePageContext();
			return { ...useEmptyStateChips(page), fetching: useIsFetching() };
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
	it('keeps the same empty list while suggestions load', async () => {
		const { release } = serveChips('thread');
		const { result, rerender } = renderOnTraceTab('thread');
		const pendingChips = result.current.chips;

		rerender({ tab: 'thread' });
		expect(result.current.isLoading).toBe(true);
		expect(result.current.chips).toBe(pendingChips);

		release();
		await waitFor(() => expect(result.current.isLoading).toBe(false));
	});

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

	it('only signals a confirmed firing on the selected rule and follows its state', async () => {
		const [rule] = alertRulesFixture;
		const key = getGetRuleByIDQueryKey({ id: rule.id });
		const setRule = (state: RuletypesAlertStateDTO, disabled = false): void => {
			queryClient.setQueryData(key, {
				status: 'success',
				data: { ...rule, state, disabled },
			});
		};
		setRule(RuletypesAlertStateDTO.firing);
		server.use(
			rest.get(`${NOZ_URL}/api/v2/assistant/empty-state/chips`, (req, res, ctx) =>
				res(ctx.json({ chips: [{ id: 'echo', text: req.url.search }] })),
			),
		);
		const { result, rerender } = renderHook(
			({ isError }: { isError: boolean }) => {
				useAlertDetailsAssistantContext({
					ruleId: rule.id,
					ruleName: rule.alert,
					isError,
				});
				const { page } = usePageContext();
				return useEmptyStateChips(page);
			},
			{
				initialProps: { isError: false },
				wrapper: ({ children }): JSX.Element => (
					<AllTheProviders
						initialRoute={`${ROUTES.ALERT_HISTORY}?ruleId=${rule.id}`}
					>
						{children}
					</AllTheProviders>
				),
			},
		);
		const history = '?surface=alert.rule.detail&active_view_path=history';
		await waitFor(() =>
			expect(result.current.chips[0]?.text).toBe(`${history}&alert_firing=true`),
		);
		act(() => setRule(RuletypesAlertStateDTO.inactive));
		await waitFor(() => expect(result.current.chips[0]?.text).toBe(history));
		act(() => setRule(RuletypesAlertStateDTO.firing, true));
		expect(result.current.chips[0]?.text).toBe(history);
		rerender({ isError: true });
		await waitFor(() =>
			expect(result.current.chips[0]?.text).toBe('?surface=other'),
		);
	});

	it('keeps a successful empty selection empty', async () => {
		server.use(
			rest.get(`${NOZ_URL}/api/v2/assistant/empty-state/chips`, (_req, res, ctx) =>
				res(ctx.json({ chips: [] })),
			),
		);
		const { result } = renderOnTraceTab('thread');
		await waitFor(() => expect(result.current.fetching).toBe(0));
		expect(result.current.chips).toStrictEqual([]);
	});

	it('reports a failed chips request and falls back to read-only starters', async () => {
		jest.spyOn(console, 'error').mockImplementation(() => {});
		server.use(
			rest.get(
				`${NOZ_URL}/api/v2/assistant/empty-state/chips`,
				createErrorResponse(500, ErrorCodeDTO.internal_error, 'boom'),
			),
		);
		const { result } = renderOnTraceTab('thread');

		await waitFor(() =>
			expect(mockCaptureException).toHaveBeenCalledWith(expect.any(Error), {
				tags: { feature: 'noz', operation: 'getEmptyStateChips' },
			}),
		);
		expect(result.current.chips).toMatchObject([
			{ id: 'noz_capabilities', text: 'What can you do?' },
			{ id: 'top_errors_last_hour' },
			{ id: 'write_log_query' },
			{ id: 'alert_guide' },
			{ id: 'dashboard_guide' },
		]);
	});
});
