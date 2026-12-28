import type {
	DashboardtypesSecondaryAxisDTO,
	TelemetrytypesSignalDTO,
} from 'api/generated/services/sigNoz.schemas';

import type { GeoMapPlacement } from 'pages/DashboardPage/DashboardContainer/Panels/kinds/GeoMapPanel/types';

import type { PanelKind } from '../../Panels/types/panelKind';
import type { LegendSeries } from 'pages/DashboardPage/DashboardContainer/Panels/utils/legendSeries';
import type { ChartQueryView } from './sections/ChartAppearanceSection/types';
import type { TableColumnOption } from '../hooks/useTableColumns';
import { EQueryType } from 'types/common/dashboard';

/**
 * Context `SectionSlot` forwards to every section editor (not spec-slice fields — those
 * come from `SectionEditorProps<K>`); each editor `Pick`s what it consumes. All optional:
 * editors resolve through the kind-erased descriptor, so receipt isn't type-guaranteed.
 */
export interface SectionEditorContext {
	legendSeries?: LegendSeries[];
	tableColumns?: TableColumnOption[];
	/** Group-by labels of the joined scalar result; the colour-by options. */
	groupColumns?: string[];
	/** Scatter Plot's size column label, if bound. */
	sizeColumnLabel?: string;
	/** Name of the column each Scatter Plot axis plots, for its label's placeholder. */
	axisColumnNames?: { x?: string; y?: string };
	/** Unit of the column each Scatter Plot axis plots. */
	axisColumnUnits?: { x?: string; y?: string };
	/** Value column keys the panel's queries produce; empty when only a run can tell. */
	valueColumnKeys?: string[];
	/** The primary axis's own label, for the threshold axis picker. */
	primaryAxisLabel?: string;
	/** The panel's `axes.secondary`, for the threshold axis picker. */
	secondaryAxes?: DashboardtypesSecondaryAxisDTO[];
	/** Slides the pane over to one axis's form; `PRIMARY_AXIS_ID` for the primary axis. */
	onEditAxis?: (axisId: string) => void;
	/** The panel's queries, for a kind that can style each on its own. */
	chartQueries?: ChartQueryView[];
	/** Slides the pane over to one query's chart appearance, by column key. */
	onEditQueryAppearance?: (columnKey: string) => void;
	/** Geo Map's rows as the preview places them, for the location status and circle size. */
	geoMapPlacement?: GeoMapPlacement;
	signal?: TelemetrytypesSignalDTO;
	panelKind?: PanelKind;
	onChangePanelKind?: (kind: PanelKind) => void;
	/** Kind the panel was opened with, offered as a revert target. */
	originalPanelKind?: PanelKind;
	yAxisUnit?: string;
	queryType?: EQueryType;
	stepInterval?: number;
	/** Unit the selected metric was sent with; drives the unit selector's mismatch warning. */
	metricUnit?: string;
	/** An editor registers the handler its header action (e.g. a quick-add "+") triggers; `null` to clear. */
	registerHeaderAction?: (handler: (() => void) | null) => void;
}
