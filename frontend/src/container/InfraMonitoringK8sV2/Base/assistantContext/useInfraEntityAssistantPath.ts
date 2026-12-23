import type { DataViewDTO } from '@signozhq/noz-client';
import { combineInitialAndUserExpression } from 'components/QueryBuilderV2/QueryV2/QuerySearch/utils';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import { toViewFilter } from 'container/AIAssistant/pageContext/utils/listViews';
import { toPageTime } from 'container/AIAssistant/pageContext/utils/time';
import { parseAsString, useQueryStates } from 'nuqs';
import { useGlobalTime } from 'store/globalTime';

import { InfraMonitoringEntity, VIEWS } from '../../constants';
import { K8S_ENTITY_EVENTS_EXPRESSION_KEY } from '../../EntityDetailsUtils/EntityEvents/hooks';
import { K8S_ENTITY_LOGS_EXPRESSION_KEY } from '../../EntityDetailsUtils/EntityLogs/hooks';
import { K8S_ENTITY_TRACES_EXPRESSION_KEY } from '../../EntityDetailsUtils/EntityTraces/hooks';
import type { EntityAttributes } from '../relations';
import { ENTITY_TAB_DATA_VIEWS } from './constants';
import { toEntityPath } from './toEntityPath';

interface UseInfraEntityAssistantPathArgs {
	category: InfraMonitoringEntity;
	attributes: EntityAttributes;
	/** The open tab. */
	view: string;
	logsAndTracesInitialExpression: string;
	eventsInitialExpression: string;
}

/** Adds the record a drawer shows as the focused path: its parents, open tab, time and the tab's filter. */
export function useInfraEntityAssistantPath({
	category,
	attributes,
	view,
	logsAndTracesInitialExpression,
	eventsInitialExpression,
}: UseInfraEntityAssistantPathArgs): void {
	// The drawer has its own time picker, so this is not the page's time.
	const selectedTime = useGlobalTime((s) => s.selectedTime);
	const [userExpressions] = useQueryStates({
		[K8S_ENTITY_LOGS_EXPRESSION_KEY]: parseAsString,
		[K8S_ENTITY_TRACES_EXPRESSION_KEY]: parseAsString,
		[K8S_ENTITY_EVENTS_EXPRESSION_KEY]: parseAsString,
	});

	const toTabDataViews = (): DataViewDTO[] | undefined => {
		const tabDataView = ENTITY_TAB_DATA_VIEWS.get(view);
		if (!tabDataView) {
			return undefined;
		}
		const { expressionKey, ...dataView } = tabDataView;
		const expression = combineInitialAndUserExpression(
			view === VIEWS.EVENTS
				? eventsInitialExpression
				: logsAndTracesInitialExpression,
			userExpressions[expressionKey] ?? '',
		);
		return [{ ...dataView, filter: toViewFilter(expression) }];
	};

	useAssistantContext({
		path: () =>
			toEntityPath(category, attributes, {
				time: toPageTime(selectedTime),
				activeViewPath: [view],
				dataViews: toTabDataViews(),
			}),
		focused: true,
	});
}
