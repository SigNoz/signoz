import type { DataViewDTO } from '@signozhq/noz-client';

import { K8S_ENTITY_EVENTS_EXPRESSION_KEY } from '../../EntityDetailsUtils/EntityEvents/hooks';
import { K8S_ENTITY_LOGS_EXPRESSION_KEY } from '../../EntityDetailsUtils/EntityLogs/hooks';
import { K8S_ENTITY_TRACES_EXPRESSION_KEY } from '../../EntityDetailsUtils/EntityTraces/hooks';

export interface EntityTabDataView extends Pick<
	DataViewDTO,
	'key' | 'shape' | 'signal'
> {
	/** The URL param that holds the filter the user typed on the tab. */
	expressionKey:
		| typeof K8S_ENTITY_LOGS_EXPRESSION_KEY
		| typeof K8S_ENTITY_TRACES_EXPRESSION_KEY
		| typeof K8S_ENTITY_EVENTS_EXPRESSION_KEY;
}
