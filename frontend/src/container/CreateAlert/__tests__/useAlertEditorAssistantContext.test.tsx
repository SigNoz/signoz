import {
	type ContextStateDTO,
	KnownAssistantSurfaceDTO,
} from '@signozhq/noz-client';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import EditAlert from 'container/EditAlert/EditAlert';
import { getEditAlertQuery } from 'container/EditAlert/utils';
import { mapQueryDataFromApi } from 'lib/newQueryBuilder/queryBuilderMappers/mapQueryDataFromApi';
import { render, waitFor } from 'tests/test-utils';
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
					name: 'critical',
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
	return snapshotAssistantContext({
		surface: KnownAssistantSurfaceDTO.alertruledetail,
		activeViewPath: [],
	})?.state;
}

function renderEditor(formState = savedState): void {
	render(
		<CreateAlertProvider
			ruleId="r-1"
			isEditMode
			initialAlertType={AlertTypes.METRICS_BASED_ALERT}
			initialAlertState={formState}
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

	it('marks the rule dirty once the form differs from the saved one', async () => {
		renderEditor({
			...savedState,
			basic: { ...savedState.basic, name: 'Renamed, not saved' },
		});

		await waitFor(() =>
			expect(editorState()?.editor).toStrictEqual({ mode: 'edit', dirty: true }),
		);
		expect(editorState()?.dataViews).toBeUndefined();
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
