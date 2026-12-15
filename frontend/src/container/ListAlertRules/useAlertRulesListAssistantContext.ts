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
	/** The view narrows the rows in the browser and keeps visit order, whatever the sort. */
	clientView: boolean;
	views: Pick<
		UseListViewsResult<RuleListFilter>,
		'activeViewId' | 'activeView' | 'isCustomActive' | 'isModified'
	>;
}

/** Adds the rule table: its filter, status chips, sort, page and saved view; no rows. */
export function useAlertRulesListAssistantContext({
	filter,
	page,
	limit,
	clientView,
	views,
}: UseAlertRulesListAssistantContextArgs): void {
	useAssistantContext({
		state: () => {
			const settings = [
				...(filter.states.length ? [{ name: 'states', value: filter.states }] : []),
				...(clientView ? [{ name: 'view', value: views.activeViewId }] : []),
			];
			return {
				dataViews: [
					{
						key: KnownDataViewKeyDTO.alert_rule_list,
						shape: DataShapeDTO.table,
						filter: filter.query ? { expression: filter.query } : undefined,
						sort: clientView
							? undefined
							: [
									{
										field: { name: filter.sort },
										direction: toSortDirection(filter.order),
									},
								],
						pagination: { page, pageSize: limit },
						settings: settings.length ? settings : undefined,
						savedView: toListSavedView(views),
					},
				],
			};
		},
	});
}
