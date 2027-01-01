import type { DataViewDTO } from '@signozhq/noz-client';
import { combineInitialAndUserExpression } from 'components/QueryBuilderV2/QueryV2/QuerySearch/utils';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import { toViewFilter } from 'container/AIAssistant/pageContext/utils/listViews';
import { useQueryStates } from 'nuqs';
import { useGlobalTime } from 'store/globalTime';

import { ENTITY_EXPRESSION_PARSERS } from './constants';
import { toDrawerTime } from './toDrawerTime';
import { toEntityPath } from './toEntityPath';
import type { UseInfraEntityAssistantPathArgs } from './types';

/** Adds the record a drawer shows as the focused path: its parents, open tab, time and the tab's filter. */
export function useInfraEntityAssistantPath({
	category,
	attributes,
	view,
	dataView,
	initialExpression,
	isActive,
}: UseInfraEntityAssistantPathArgs): void {
	// The drawer has its own time picker, so this is not the page's time.
	const selectedTime = useGlobalTime((s) => s.selectedTime);
	const lastComputedMinMax = useGlobalTime((s) => s.lastComputedMinMax);
	const [userExpressions] = useQueryStates(ENTITY_EXPRESSION_PARSERS);

	const toDataViews = (): DataViewDTO[] | undefined => {
		if (!dataView) {
			return undefined;
		}
		const { expressionKey, ...rest } = dataView;
		const expression = combineInitialAndUserExpression(
			initialExpression,
			userExpressions[expressionKey] ?? '',
		);
		return [{ ...rest, filter: toViewFilter(expression) }];
	};

	useAssistantContext({
		path: () =>
			isActive
				? toEntityPath(category, attributes, {
						time: toDrawerTime({ selectedTime, lastComputedMinMax }),
						activeViewPath: [view],
						dataViews: toDataViews(),
					})
				: null,
		focused: isActive,
	});
}
