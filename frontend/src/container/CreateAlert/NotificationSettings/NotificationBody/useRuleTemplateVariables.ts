import { useMemo } from 'react';
import { useTemplateFunctions } from 'api/notificationTemplates/useTemplateFunctions';
import { useTemplateVariables } from 'api/notificationTemplates/useTemplateVariables';
import type {
	TemplateFunction,
	TemplateRule,
	TemplateVariable,
} from 'api/notificationTemplates/types';
import type { EditorVariable } from 'components/MarkdownEditor/types';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { getActiveBuilder } from 'lib/query/builderSlot';

import {
	LABEL_VARIABLE_BADGE,
	toMenuVariables,
} from 'pages/AlertList/NotificationTemplates/components/NotificationTemplateEditor/constants';

interface UseRuleTemplateVariablesReturn {
	/** For the Variables menu, without the leading `$`. */
	menuVariables: EditorVariable[];
	/** For autocomplete; empty until the API answers. */
	variables: TemplateVariable[];
	functions: TemplateFunction[];
}

const NO_VARIABLES: TemplateVariable[] = [];
const NO_FUNCTIONS: TemplateFunction[] = [];

/**
 * The body's variables from the variables API. Until it answers, or if it
 * fails, the menu falls back to the query's group-by keys so label variables
 * stay insertable.
 */
function useRuleTemplateVariables(
	rule: TemplateRule,
): UseRuleTemplateVariablesReturn {
	const { currentQuery } = useQueryBuilder();
	const { data } = useTemplateVariables(rule);
	const { data: functions } = useTemplateFunctions();
	const body = data?.data.bodyVariables;

	const fallback = useMemo((): EditorVariable[] => {
		const labelKeys = new Set(
			getActiveBuilder(currentQuery).queryData.flatMap((query) =>
				query.groupBy.map((groupBy) => groupBy.key),
			),
		);
		return [...labelKeys].map((key): EditorVariable => ({
			name: `labels.${key}`,
			badge: LABEL_VARIABLE_BADGE,
		}));
	}, [currentQuery]);

	const menuVariables = useMemo(
		(): EditorVariable[] => (body ? toMenuVariables(body) : fallback),
		[body, fallback],
	);

	return {
		menuVariables,
		variables: body ?? NO_VARIABLES,
		functions: functions?.data ?? NO_FUNCTIONS,
	};
}

export default useRuleTemplateVariables;
