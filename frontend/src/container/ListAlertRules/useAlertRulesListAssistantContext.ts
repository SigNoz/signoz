import { DataShapeDTO, KnownDataViewKeyDTO } from '@signozhq/noz-client';
import {
	toListSavedView,
	toSortDirection,
} from 'container/AIAssistant/pageContext/utils/listViews';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import type { UseListViewsResult } from 'hooks/listViews/types';

import type { RuleListFilter } from './types';

interface UseAlertRulesListAssistantContextArgs {
	/** The applied filter, not the draft in the search box. */
	filter: RuleListFilter;
	page: number;
	limit: number;
	views: Pick<
		UseListViewsResult<RuleListFilter>,
		'activeView' | 'isCustomActive' | 'isModified'
	>;
}

/** Adds the rule table: its filter, status chips, sort, page and saved view; no rows. */
export function useAlertRulesListAssistantContext({
	filter,
	page,
	limit,
	views,
}: UseAlertRulesListAssistantContextArgs): void {
	useAssistantContext({
		state: () => ({
			dataViews: [
				{
					key: KnownDataViewKeyDTO.alert_rule_list,
					shape: DataShapeDTO.table,
					filter: filter.query ? { expression: filter.query } : undefined,
					sort: [
						{
							field: { name: filter.sort },
							direction: toSortDirection(filter.order),
						},
					],
					pagination: { page, pageSize: limit },
					settings: filter.states.length
						? [{ name: 'states', value: filter.states }]
						: undefined,
					savedView: toListSavedView(views),
				},
			],
		}),
	});
}
