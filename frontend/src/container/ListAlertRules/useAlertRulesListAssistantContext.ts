import { DataShapeDTO, KnownDataViewKeyDTO } from '@signozhq/noz-client';
import {
	toListSavedView,
	toViewSort,
	toViewFilter,
} from 'container/AIAssistant/pageContext/utils/listViews';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';

import type { RuleListFilter } from './types';
import type { UseAlertRuleViewsResult } from './useAlertRuleViews';

interface UseAlertRulesListAssistantContextArgs {
	/** The applied filter, not the draft in the search box. */
	filter: RuleListFilter;
	page: number;
	pageSize: number;
	views: Pick<
		UseAlertRuleViewsResult,
		'activeViewId' | 'activeView' | 'isCustomActive' | 'isModified'
	> & {
		/** The active view narrows the rows in the browser. */
		clientView: boolean;
	};
}

/** Adds the rule table: its filter, status chips, sort, page and saved view; no rows. */
export function useAlertRulesListAssistantContext({
	filter,
	page,
	pageSize,
	views,
}: UseAlertRulesListAssistantContextArgs): void {
	useAssistantContext({
		state: () => {
			const settings = [
				...(filter.states.length ? [{ name: 'states', value: filter.states }] : []),
				...(views.clientView ? [{ name: 'view', value: views.activeViewId }] : []),
			];
			return {
				dataViews: [
					{
						key: KnownDataViewKeyDTO.alert_rule_list,
						shape: DataShapeDTO.table,
						filter: toViewFilter(filter.query),
						// Recently viewed keeps visit order, whatever the sort.
						sort: views.clientView
							? undefined
							: toViewSort(filter.sort, filter.order),
						pagination: { page, pageSize },
						settings,
						savedView: toListSavedView(views),
					},
				],
			};
		},
	});
}
