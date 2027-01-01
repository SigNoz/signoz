import {
	type DataViewDTO,
	DataShapeDTO,
	KnownDataSignalDTO,
} from '@signozhq/noz-client';

import { InfraMonitoringEntity } from '../../constants';
import { ENTITY_KINDS } from './constants';

/** The view of a category's list, on its page or in a drawer's Overview tab. */
export function toListDataView(
	category: InfraMonitoringEntity,
): Pick<DataViewDTO, 'key' | 'shape' | 'signal'> {
	return {
		key: `${ENTITY_KINDS[category]}_list`,
		shape: DataShapeDTO.table,
		signal: KnownDataSignalDTO.metrics,
	};
}
