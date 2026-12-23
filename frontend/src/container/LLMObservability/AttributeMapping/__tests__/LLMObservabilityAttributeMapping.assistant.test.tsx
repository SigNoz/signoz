import type { ContextNodeDTO } from '@signozhq/noz-client';
import ROUTES from 'constants/routes';
import { snapshot } from 'container/AIAssistant/pageContext/store/__tests__/pageContextTestUtils';
import { useAssistantPageStore } from 'container/AIAssistant/pageContext/store/useAssistantPageStore';
import { useAuthZ } from 'lib/authz/hooks/useAuthZ/useAuthZ';
import {
	mockUseAuthZDenyAll,
	mockUseAuthZGrantAll,
} from 'lib/authz/utils/authz-test-utils';
import { rest, server } from 'mocks-server/server';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import { TAB_KEY, TEST_TAB } from '../constants';
import LLMObservabilityAttributeMapping from '../LLMObservabilityAttributeMapping';
import {
	GROUPS_ENDPOINT,
	makeGroupsResponse,
	makeMappersResponse,
	mappersEndpoint,
	mockGroups,
	mockMappers,
} from './fixtures';

jest.mock('lib/authz/hooks/useAuthZ/useAuthZ');

const GROUP = {
	kind: 'attribute_mapping_group',
	resourceId: 'group-1',
	resourceName: 'demo',
};

function openNodes(): ContextNodeDTO[] | undefined {
	return snapshot().activePaths?.[0].nodes;
}

describe('LLMObservabilityAttributeMapping — assistant context', () => {
	beforeEach(() => {
		jest.mocked(useAuthZ).mockImplementation(mockUseAuthZGrantAll);
		server.use(
			rest.get(GROUPS_ENDPOINT, (_req, res, ctx) =>
				res(ctx.status(200), ctx.json(makeGroupsResponse(mockGroups))),
			),
			rest.get(mappersEndpoint('group-1'), (_req, res, ctx) =>
				res(ctx.status(200), ctx.json(makeMappersResponse(mockMappers))),
			),
		);
	});

	it('sends the open tab and whether the staged edits are saved', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<LLMObservabilityAttributeMapping />);
		const toggle = await screen.findByTestId('group-enabled-group-1');
		expect(snapshot().state).toStrictEqual({
			editor: { mode: 'edit', dirty: false },
		});
		expect(useAssistantPageStore.getState().activeViewPath).toStrictEqual([
			'attribute_mappings',
		]);

		await user.click(toggle);

		expect(snapshot().state).toStrictEqual({
			editor: { mode: 'edit', dirty: true },
		});
	});

	it('opens the tab named in the url and sends it', async () => {
		render(<LLMObservabilityAttributeMapping />, undefined, {
			initialRoute: `${ROUTES.AI_OBSERVABILITY_ATTRIBUTE_MAPPING}?${TAB_KEY}=${TEST_TAB}`,
		});

		expect(await screen.findByTestId('test-tab')).toBeInTheDocument();
		expect(useAssistantPageStore.getState().activeViewPath).toStrictEqual([
			'test',
		]);
	});

	it('sends the tab but no editor for a user who can only read the mappings', async () => {
		jest.mocked(useAuthZ).mockImplementation(mockUseAuthZDenyAll);
		render(<LLMObservabilityAttributeMapping />);
		await screen.findByTestId('group-name-group-1');

		expect(useAssistantPageStore.getState().activeViewPath).toStrictEqual([
			'attribute_mappings',
		]);
		expect(snapshot().state).toBeUndefined();
	});

	it('sends the group open in the drawer, marked unsaved once its form changes', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<LLMObservabilityAttributeMapping />);

		await user.click(await screen.findByTestId('group-actions-group-1'));
		await user.click(
			await screen.findByTestId('group-actions-group-1-item-edit'),
		);
		await waitFor(() =>
			expect(openNodes()).toStrictEqual([
				{ target: GROUP, state: { editor: { mode: 'edit', dirty: false } } },
			]),
		);

		await user.click(screen.getByTestId('group-form-enabled'));
		expect(openNodes()?.[0].state?.editor?.dirty).toBe(true);
	});

	it('sends a new group without an id, as unsaved', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<LLMObservabilityAttributeMapping />);

		await screen.findByTestId('group-name-group-1');
		await user.click(screen.getByTestId('add-group-row'));

		await waitFor(() =>
			expect(openNodes()).toStrictEqual([
				{
					target: { kind: 'attribute_mapping_group' },
					state: { editor: { mode: 'create', dirty: true } },
				},
			]),
		);
	});

	it('sends the mapping open in the drawer below its group', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<LLMObservabilityAttributeMapping />);

		await user.click(await screen.findByTestId('group-expand-group-1'));
		await user.click(await screen.findByTestId('mapper-actions-mapper-1'));
		await user.click(
			await screen.findByTestId('mapper-actions-mapper-1-item-edit'),
		);

		await waitFor(() =>
			expect(openNodes()).toStrictEqual([
				{ target: GROUP },
				{
					target: {
						kind: 'attribute_mapping',
						resourceId: 'mapper-1',
						resourceName: 'gen_ai.request.model',
					},
					state: { editor: { mode: 'edit', dirty: false } },
				},
			]),
		);
	});
});
