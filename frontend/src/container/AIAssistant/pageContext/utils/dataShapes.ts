import { DataShapeDTO } from '@signozhq/noz-client';
import { PANEL_TYPES } from 'constants/queryBuilder';

/** How each panel lays out its data; grouped values (tables, pies, histograms) read as a table. */
const PANEL_SHAPES: Record<PANEL_TYPES, DataShapeDTO> = {
	[PANEL_TYPES.LIST]: DataShapeDTO.list,
	[PANEL_TYPES.TRACE]: DataShapeDTO.list,
	[PANEL_TYPES.TIME_SERIES]: DataShapeDTO.timeseries,
	[PANEL_TYPES.BAR]: DataShapeDTO.timeseries,
	[PANEL_TYPES.AREA]: DataShapeDTO.timeseries,
	[PANEL_TYPES.HEATMAP]: DataShapeDTO.timeseries,
	[PANEL_TYPES.VALUE]: DataShapeDTO.value,
	[PANEL_TYPES.TABLE]: DataShapeDTO.table,
	[PANEL_TYPES.SCATTER]: DataShapeDTO.table,
	[PANEL_TYPES.PIE]: DataShapeDTO.table,
	[PANEL_TYPES.HISTOGRAM]: DataShapeDTO.table,
	[PANEL_TYPES.DISTRIBUTION]: DataShapeDTO.table,
	[PANEL_TYPES.GEO_MAP]: DataShapeDTO.table,
	[PANEL_TYPES.TOP_LIST]: DataShapeDTO.table,
	[PANEL_TYPES.TEXT]: DataShapeDTO.table,
	[PANEL_TYPES.EMPTY_WIDGET]: DataShapeDTO.table,
};

export function toDataShape(panelType: PANEL_TYPES): DataShapeDTO {
	return PANEL_SHAPES[panelType];
}
