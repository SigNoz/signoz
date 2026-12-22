import { EditorModeDTO } from '@signozhq/noz-client';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

import {
	hasAlertQueryChanged,
	hasAlertStateChanged,
	toAlertQueryView,
} from './alertAssistantContext';
import { useCreateAlertState } from './context';
import type { CreateAlertState } from './context/types';

interface UseAlertEditorAssistantContextArgs {
	/** Absent while creating a rule. */
	savedQuery: Query | undefined;
}

/** Adds the editor's mode and unsaved flag, and the query the preview ran once it differs from the saved rule. */
export function useAlertEditorAssistantContext({
	savedQuery,
}: UseAlertEditorAssistantContextArgs): void {
	const { currentQuery, stagedQuery } = useQueryBuilder();
	const {
		alertState,
		thresholdState,
		evaluationWindow,
		advancedOptions,
		notificationSettings,
		initialAlertState,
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
			const isDirty =
				!savedQuery ||
				hasAlertStateChanged(initialAlertState, form) ||
				hasAlertQueryChanged(savedQuery, currentQuery);
			const shouldSendQuery =
				stagedQuery &&
				(!savedQuery || hasAlertQueryChanged(savedQuery, stagedQuery));
			return {
				editor: {
					mode: savedQuery ? EditorModeDTO.edit : EditorModeDTO.create,
					dirty: isDirty,
				},
				dataViews: shouldSendQuery
					? [toAlertQueryView(stagedQuery, alertState.yAxisUnit)]
					: undefined,
			};
		},
	});
}
