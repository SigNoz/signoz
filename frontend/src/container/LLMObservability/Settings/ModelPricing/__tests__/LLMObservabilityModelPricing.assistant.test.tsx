import {
	firstDataView,
	snapshot,
} from 'container/AIAssistant/pageContext/store/__tests__/pageContextTestUtils';
import { useAssistantPageStore } from 'container/AIAssistant/pageContext/store/useAssistantPageStore';
import ROUTES from 'constants/routes';
import { rest, server } from 'mocks-server/server';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
	within,
} from 'tests/test-utils';

import { SEARCH_KEY, SOURCE_KEY } from '../constants';
import LLMObservabilityModelPricing from '../LLMObservabilityModelPricing';
import { LLM_PRICING_ENDPOINT, makeListResponse, mockRules } from './fixtures';

function renderPage(search = ''): void {
	server.use(
		rest.get(LLM_PRICING_ENDPOINT, (_req, res, ctx) =>
			res(ctx.status(200), ctx.json(makeListResponse(mockRules))),
		),
	);
	render(<LLMObservabilityModelPricing />, undefined, {
		initialRoute: `${ROUTES.AI_OBSERVABILITY_CONFIGURATION}${search}`,
	});
}

describe('LLMObservabilityModelPricing — assistant context', () => {
	it('sends the source filter, page and that a search is applied, but not its text', async () => {
		renderPage(`?${SOURCE_KEY}=override&${SEARCH_KEY}=gpt`);

		await waitFor(() =>
			expect(firstDataView()).toStrictEqual({
				key: 'model_cost_list',
				shape: 'table',
				pagination: { page: 1, pageSize: 20 },
				settings: [
					{ name: 'source', value: 'override' },
					{ name: 'search_applied', value: true },
				],
			}),
		);
		expect(useAssistantPageStore.getState().activeViewPath).toStrictEqual([
			'model_costs',
		]);
	});

	it('stops sending the model cost list once the unpriced models tab is open', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderPage();
		await waitFor(() => expect(firstDataView()).toBeDefined());

		await user.click(screen.getByRole('tab', { name: /unpriced models/i }));

		await waitFor(() => expect(firstDataView()).toBeUndefined());
		expect(useAssistantPageStore.getState().activeViewPath).toStrictEqual([
			'unpriced_models',
		]);
	});

	it('sends the model cost open in the drawer by its id', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderPage();

		await screen.findByTestId('model-cell-name-rule-openai');
		await user.click(
			within(screen.getByTestId('model-cost-row-rule-openai')).getByRole('button'),
		);
		await user.click(await screen.findByRole('menuitem', { name: /edit/i }));

		await waitFor(() =>
			expect(snapshot().activePaths).toStrictEqual([
				{
					focused: true,
					nodes: [
						{
							target: { kind: 'model_pricing_rule', resourceId: 'rule-openai' },
							state: { editor: { mode: 'edit', dirty: false } },
						},
					],
				},
			]),
		);
	});
});
