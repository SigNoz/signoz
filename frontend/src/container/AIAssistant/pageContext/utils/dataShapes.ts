import { DataShapeDTO } from '@signozhq/noz-client';
import { PANEL_TYPES } from 'constants/queryBuilder';

const PANEL_SHAPES: Partial<Record<PANEL_TYPES, DataShapeDTO>> = {
	[PANEL_TYPES.LIST]: DataShapeDTO.list,
	[PANEL_TYPES.TRACE]: DataShapeDTO.list,
	[PANEL_TYPES.TIME_SERIES]: DataShapeDTO.timeseries,
	[PANEL_TYPES.BAR]: DataShapeDTO.timeseries,
	[PANEL_TYPES.AREA]: DataShapeDTO.timeseries,
	[PANEL_TYPES.HEATMAP]: DataShapeDTO.timeseries,
	[PANEL_TYPES.VALUE]: DataShapeDTO.value,
};

/** How a view lays out its data; grouped values (tables, pies, histograms) read as a table. */
export function toDataShape(panelType: PANEL_TYPES): DataShapeDTO {
	return PANEL_SHAPES[panelType] ?? DataShapeDTO.table;
}
