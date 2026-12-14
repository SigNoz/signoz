import { EditorModeDTO } from '@signozhq/noz-client';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { isEqual } from 'lodash-es';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

import {
	hasAlertQueryChanged,
	toAlertQueryView,
} from './alertAssistantContext';
import { useCreateAlertState } from './context';
import type { CreateAlertState } from './context/types';

interface SavedAlert {
	query: Query;
	state: CreateAlertState;
}

interface UseAlertEditorAssistantContextArgs {
	/** The rule as saved; absent while creating one. */
	saved?: SavedAlert;
}

// Threshold ids are minted per load, so two loads of one rule differ only by them.
function withoutThresholdIds(state: CreateAlertState): unknown {
	return {
		...state,
		threshold: {
			...state.threshold,
			thresholds: state.threshold.thresholds.map(({ id: _id, ...rest }) => rest),
		},
	};
}

/** Adds the editor's mode and unsaved flag, and the query the preview ran once it differs from the saved rule. */
export function useAlertEditorAssistantContext({
	saved,
}: UseAlertEditorAssistantContextArgs = {}): void {
	const { currentQuery, stagedQuery } = useQueryBuilder();
	const {
		alertState,
		thresholdState,
		evaluationWindow,
		advancedOptions,
		notificationSettings,
	} = useCreateAlertState();

	useAssistantContext({
		state: () => {
			const form: CreateAlertState = {
				basic: alertState,
				threshold: thresholdState,
				evaluationWindow,
				advancedOptions,
				notificationSettings,
			};
			const dirty =
				!saved ||
				!isEqual(withoutThresholdIds(form), withoutThresholdIds(saved.state)) ||
				hasAlertQueryChanged(saved.query, currentQuery);
			const showsQuery =
				stagedQuery && (!saved || hasAlertQueryChanged(saved.query, stagedQuery));
			return {
				editor: {
					mode: saved ? EditorModeDTO.edit : EditorModeDTO.create,
					dirty,
				},
				dataViews: showsQuery
					? [toAlertQueryView(stagedQuery, alertState.yAxisUnit)]
					: undefined,
			};
		},
	});
}
