import type { FieldRefDTO } from '@signozhq/noz-client';
import type { TelemetryFieldKey } from 'api/v5/v5';
import type { PANEL_TYPES } from 'constants/queryBuilder';
import { TIMESTAMP_FIELD } from 'container/TracesExplorer/ListView/configs';

import type { ExplorerView } from './types';

export function toVisibleFields(columns: TelemetryFieldKey[]): FieldRefDTO[] {
	return columns.map(({ name, fieldContext }) =>
		fieldContext ? { name, fieldContext } : { name },
	);
}

/** The columns an explorer panel shows, with the timestamp first where the panel pins it. */
export function toExplorerVisibleFields(
	view: ExplorerView,
	panelType: PANEL_TYPES,
	columns: TelemetryFieldKey[],
): FieldRefDTO[] {
	return toVisibleFields(
		view.timestampPanels?.includes(panelType)
			? [
					TIMESTAMP_FIELD,
					...columns.filter(({ name }) => name !== TIMESTAMP_FIELD.name),
				]
			: columns,
	);
}
