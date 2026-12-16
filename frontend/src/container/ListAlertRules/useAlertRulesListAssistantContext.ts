import { DataShapeDTO, KnownDataViewKeyDTO } from '@signozhq/noz-client';
import {
	toListSavedView,
	toListSort,
} from 'container/AIAssistant/pageContext/utils/listViews';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';

import type { RuleListFilter } from './types';
import type { UseAlertRuleViewsResult } from './useAlertRuleViews';

interface UseAlertRulesListAssistantContextArgs {
	/** The applied filter, not the draft in the search box. */
	filter: RuleListFilter;
	page: number;
	limit: number;
	views: Pick<
		UseAlertRuleViewsResult,
		'activeViewId' | 'activeView' | 'isCustomActive' | 'isModified' | 'clientView'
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
						filter: filter.query ? { expression: filter.query } : undefined,
						// Recently viewed keeps visit order, whatever the sort.
						sort: views.clientView
							? undefined
							: toListSort(filter.sort, filter.order),
						pagination: { page, pageSize: limit },
						settings: settings.length ? settings : undefined,
						savedView: toListSavedView(views),
					},
				],
			};
		},
	});
}
