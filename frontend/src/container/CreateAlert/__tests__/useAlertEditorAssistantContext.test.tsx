import type { ContextStateDTO } from '@signozhq/noz-client';
import { snapshot } from 'container/AIAssistant/pageContext/store/__tests__/pageContextTestUtils';
import EditAlert from 'container/EditAlert/EditAlert';
import { getEditAlertQuery } from 'container/EditAlert/utils';
import { mapQueryDataFromApi } from 'lib/newQueryBuilder/queryBuilderMappers/mapQueryDataFromApi';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
	within,
} from 'tests/test-utils';
import { AlertTypes } from 'types/api/alerts/alertTypes';
import type { PostableAlertRuleV2 } from 'types/api/alerts/alertTypes';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

import { defaultPostableAlertRuleV2 } from '../constants';
import { CreateAlertProvider } from '../context';
import { buildInitialAlertDef } from '../context/utils';
import CreateAlert from '../CreateAlert';
import { getCreateAlertLocalStateFromAlertDef } from '../utils';

const savedRule: PostableAlertRuleV2 = {
	...defaultPostableAlertRuleV2,
	condition: {
		...defaultPostableAlertRuleV2.condition,
		thresholds: {
			kind: 'basic',
			spec: [
				{
					// Any other name gets a random color on each load.
					name: 'page-oncall',
					target: 80,
					matchType: '1',
					op: '1',
					channels: [],
					targetUnit: '',
				},
			],
		},
	},
};

const savedState = getCreateAlertLocalStateFromAlertDef(savedRule);

// The editor writes its query to the URL on mount; the test navigation never does, so start there.
function withQuery(path: string, query: Query): string {
	return `${path}&compositeQuery=${encodeURIComponent(
		encodeURIComponent(JSON.stringify(query)),
	)}`;
}

function editorState(): ContextStateDTO | null | undefined {
	return snapshot().state;
}

function renderEditor(): void {
	render(
		<CreateAlertProvider
			ruleId="r-1"
			isEditMode
			initialAlertType={AlertTypes.METRICS_BASED_ALERT}
			initialAlertState={savedState}
		>
			<EditAlert initialAlert={savedRule} />
		</CreateAlertProvider>,
		undefined,
		{
			initialRoute: withQuery(
				'/alerts/overview?ruleId=r-1',
				getEditAlertQuery(
					savedRule.condition.compositeQuery,
					AlertTypes.METRICS_BASED_ALERT,
				),
			),
		},
	);
}

describe('useAlertEditorAssistantContext', () => {
	it('sends a saved rule as clean, with no query, once it loads', async () => {
		renderEditor();

		await waitFor(() =>
			expect(editorState()).toStrictEqual({
				editor: { mode: 'edit', dirty: false },
			}),
		);
	});

	it('marks the rule dirty once a threshold is edited', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderEditor();

		const nameInput = within(
			await screen.findByTestId('threshold-name-input'),
		).getByRole('textbox');
		await waitFor(() => expect(nameInput).toHaveValue('page-oncall'));
		expect(editorState()?.editor).toStrictEqual({ mode: 'edit', dirty: false });

		await user.type(nameInput, '-eu');

		expect(editorState()).toStrictEqual({
			editor: { mode: 'edit', dirty: true },
		});
	});

	it('counts a threshold value typed back to the saved one as clean', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderEditor();

		const valueInput = within(
			await screen.findByTestId('threshold-value-input'),
		).getByRole('spinbutton');
		await waitFor(() => expect(valueInput).toHaveValue(80));

		await user.clear(valueInput);
		await user.type(valueInput, '90');
		expect(editorState()?.editor?.dirty).toBe(true);

		await user.clear(valueInput);
		await user.type(valueInput, '80');
		expect(editorState()?.editor?.dirty).toBe(false);
	});

	it('sends a new rule as unsaved, with the query the preview ran', async () => {
		const alertType = AlertTypes.METRICS_BASED_ALERT;
		render(<CreateAlert alertType={alertType} />, undefined, {
			initialRoute: withQuery(
				`/alerts/new?alertType=${alertType}`,
				mapQueryDataFromApi(
					buildInitialAlertDef(alertType).condition.compositeQuery,
				),
			),
		});

		await waitFor(() =>
			expect(editorState()).toMatchObject({
				editor: { mode: 'create', dirty: true },
				dataViews: [{ key: 'alert_query', signal: 'metrics' }],
			}),
		);
	});
});
