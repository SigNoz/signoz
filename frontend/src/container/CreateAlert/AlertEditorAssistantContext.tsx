import { EditorModeDTO } from '@signozhq/noz-client';
import { useAssistantState } from 'container/AIAssistant/pageContext/hooks/useAssistantState';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { isEqual } from 'lodash-es';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

import {
	hasAlertQueryChanged,
	toAlertQueryView,
} from './alertAssistantContext';
import { useCreateAlertState } from './context';
import type { CreateAlertState } from './context/types';

interface AlertEditorAssistantContextProps {
	/** The rule as saved; absent while creating one. */
	saved?: { query: Query; state: CreateAlertState };
}

/** Adds the editor's mode and unsaved flag, and the query the preview ran once it differs from the saved rule. */
export function AlertEditorAssistantContext({
	saved,
}: AlertEditorAssistantContextProps): null {
	const { currentQuery, stagedQuery } = useQueryBuilder();
	const {
		alertState,
		thresholdState,
		evaluationWindow,
		advancedOptions,
		notificationSettings,
	} = useCreateAlertState();

	useAssistantState(() => {
		const form: CreateAlertState = {
			basic: alertState,
			threshold: thresholdState,
			evaluationWindow,
			advancedOptions,
			notificationSettings,
		};
		const dirty =
			!saved ||
			!isEqual(form, saved.state) ||
			hasAlertQueryChanged(saved.query, currentQuery);
		const showsQuery =
			stagedQuery && (!saved || hasAlertQueryChanged(saved.query, stagedQuery));
		return {
			state: {
				editor: {
					mode: saved ? EditorModeDTO.edit : EditorModeDTO.create,
					dirty,
				},
				dataViews: showsQuery
					? [toAlertQueryView(stagedQuery, alertState.yAxisUnit)]
					: undefined,
			},
		};
	});

	return null;
}
