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

interface UseAlertEditorAssistantContextArgs {
	/** The rule's query as saved; absent while creating one. */
	savedQuery?: Query;
}

// The value input stores text; compare the number the rule saves.
function withNumericThresholds(
	state: CreateAlertState | undefined,
): CreateAlertState | undefined {
	return (
		state && {
			...state,
			threshold: {
				...state.threshold,
				thresholds: state.threshold.thresholds.map((threshold) => ({
					...threshold,
					thresholdValue: parseFloat(String(threshold.thresholdValue)),
				})),
			},
		}
	);
}

/** Adds the editor's mode and unsaved flag, and the query the preview ran once it differs from the saved rule. */
export function useAlertEditorAssistantContext({
	savedQuery,
}: UseAlertEditorAssistantContextArgs = {}): void {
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
			const dirty =
				!savedQuery ||
				!isEqual(
					withNumericThresholds(form),
					withNumericThresholds(initialAlertState),
				) ||
				hasAlertQueryChanged(savedQuery, currentQuery);
			const showsQuery =
				stagedQuery &&
				(!savedQuery || hasAlertQueryChanged(savedQuery, stagedQuery));
			return {
				editor: {
					mode: savedQuery ? EditorModeDTO.edit : EditorModeDTO.create,
					dirty,
				},
				dataViews: showsQuery
					? [toAlertQueryView(stagedQuery, alertState.yAxisUnit)]
					: undefined,
			};
		},
	});
}
