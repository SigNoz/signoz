import { type ReactNode, useCallback, useMemo } from 'react';
import { Earth } from '@signozhq/icons';
import type { DashboardtypesGeoMapPanelSpecDTO } from 'api/generated/services/sigNoz.schemas';
import { useIsDarkMode } from 'hooks/useDarkMode';
import GeoMap from 'lib/visualization/charts/GeoMap/GeoMap';
import { isSubdivisionCountry } from 'lib/visualization/charts/GeoMap/geo/subdivisions';
import type { GeoMapSelection } from 'lib/visualization/charts/GeoMap/types';
import { DRILLDOWN_HINT } from 'lib/visualization/tooltip/hints';

import NoData from '../../../../components/NoData/NoData';
import PanelMessage from '../../../../components/PanelMessage/PanelMessage';
import type { PanelRendererProps } from '../../../../types/rendererProps';
import {
	resolveDecimalPrecision,
	resolveLegendPosition,
} from '../../../../utils/chartAppearance/resolvers';
import {
	pickBuilderQueryName,
	resolveInteractionContext,
} from '../../../../interactions/resolveContext';
import { formatPanelValue } from '../../../../utils/formatPanelValue';
import { getBuilderQueries } from '../../../../utils/getBuilderQueries';
import { getColumnUnit } from '../../../../utils/getColumnUnit';
import { getJoinedScalarTable } from '../../../../utils/getJoinedScalarTable';
import { getPanelTimeRange } from '../../../../utils/getPanelTimeRange';
import { getValueColumnLabels } from '../../../../utils/getValueColumnLabels';
import { toPanelThreshold } from '../../../../utils/mapComparisonThreshold';
import {
	resolveBubbleRadius,
	resolveColors,
	resolveColorScale,
	toColorKeys,
} from '../../utils/chartOptions';
import { toRawText } from '../../utils/cellValues';
import { prepareGeoMapData } from '../../utils/prepareData';
import { withTooltipDetails } from '../../utils/tooltipDetails';
import { LocationKind } from '../../types';
import { useLoadedSubdivisions } from '../../hooks/useLoadedSubdivisions';
import { getGeoMapEmptyMessage } from '../../utils/warnings';

/** The map and everything that loads with it; split from the renderer so dashboards without a map never fetch it. */
export default function GeoMapPanelBody({
	panelId,
	panel,
	data,
	isFetching,
	refetch,
	interactions,
}: PanelRendererProps<'signoz/GeoMapPanel'>): JSX.Element {
	const isDarkMode = useIsDarkMode();
	const spec = useMemo<DashboardtypesGeoMapPanelSpecDTO>(
		() => panel.spec.plugin.spec,
		[panel.spec.plugin.spec],
	);
	const { map, location, chartAppearance, formatting } = spec;
	const thresholds = useMemo(
		() => (spec.thresholds ?? []).map(toPanelThreshold),
		[spec.thresholds],
	);
	const country = isSubdivisionCountry(map?.viewCountry)
		? map?.viewCountry
		: undefined;
	const statesCountry = map?.view === 'country' ? country : undefined;
	const subdivisions = useLoadedSubdivisions(statesCountry);

	const table = useMemo(() => getJoinedScalarTable(data), [data]);
	const geoData = useMemo(
		() =>
			prepareGeoMapData({
				table,
				location,
				map,
				scale: resolveColorScale(chartAppearance?.colors),
				subdivisions,
				thresholds,
				columnUnits: formatting?.columnUnits ?? undefined,
			}),
		[
			table,
			location,
			map,
			chartAppearance?.colors,
			subdivisions,
			thresholds,
			formatting?.columnUnits,
		],
	);

	const columnUnits = formatting?.columnUnits;
	const precision = resolveDecimalPrecision(formatting?.decimalPrecision);
	const formatterFor = useCallback(
		(columnId: string) =>
			(value: number): string =>
				formatPanelValue(
					value,
					getColumnUnit(columnId, columnUnits ?? {}),
					precision,
				),
		[columnUnits, precision],
	);
	const labels = useMemo(
		() => getValueColumnLabels(table?.columns ?? []),
		[table?.columns],
	);
	const { colorColumn, sizeColumn } = geoData;
	const formatValue = useMemo(
		() => formatterFor(colorColumn?.id ?? ''),
		[formatterFor, colorColumn?.id],
	);
	const sizeMetric = useMemo(
		() =>
			sizeColumn && {
				label: labels[sizeColumn.id] ?? sizeColumn.name,
				formatValue: formatterFor(sizeColumn.id),
			},
		[sizeColumn, labels, formatterFor],
	);
	const { regions, points } = useMemo(
		() => withTooltipDetails({ table, data: geoData, labels, formatterFor }),
		[table, geoData, labels, formatterFor],
	);
	const colors = useMemo(
		() => resolveColors(chartAppearance?.colors),
		[chartAppearance?.colors],
	);
	const bubbleRadius = useMemo(
		() => resolveBubbleRadius(chartAppearance?.bubbles, geoData.layer),
		[chartAppearance?.bubbles, geoData.layer],
	);
	const colorKeys = useMemo(
		() =>
			toColorKeys(
				thresholds,
				colorColumn
					? getColumnUnit(colorColumn.id, formatting?.columnUnits ?? {})
					: undefined,
			),
		[thresholds, colorColumn, formatting?.columnUnits],
	);

	const builderQueries = useMemo(
		() => getBuilderQueries(panel.spec.queries || []),
		[panel.spec.queries],
	);
	// Color's query first, then size's: a formula is not a builder query, and a map of
	// only formulas takes no click.
	const drilldownQueryName = pickBuilderQueryName(
		[colorColumn?.queryName, sizeColumn?.queryName],
		builderQueries,
	);
	const hasPlaceActions = !!interactions && !!drilldownQueryName;
	// A click pins the map's tooltip, and the panel's actions for the place dock under it.
	const tooltipActions = useCallback(
		({ datum, point }: GeoMapSelection, dismiss: () => void): ReactNode => {
			const row =
				table?.rows[geoData.rowIndexById.get(point?.id ?? datum.code) ?? -1];
			if (!row) {
				return null;
			}
			const groupColumns = (table?.columns ?? []).filter(
				(column) => !column.isValueColumn,
			);
			const context = resolveInteractionContext({
				panelId,
				queryName: drilldownQueryName,
				builderQueries,
				labels: Object.fromEntries(
					groupColumns.map((column) => [
						column.name,
						toRawText(row.data[column.id]),
					]),
				),
				timeRange: getPanelTimeRange(data.requestPayload),
				label: point
					? point.label || `${point.lat.toFixed(2)}, ${point.lon.toFixed(2)}`
					: datum.raw,
			});
			return context && interactions?.renderActions(context, dismiss);
		},
		[
			interactions,
			panelId,
			table,
			geoData.rowIndexById,
			drilldownQueryName,
			builderQueries,
			data.requestPayload,
		],
	);
	const emptyMessage = getGeoMapEmptyMessage(geoData, location?.mode);
	const isDrawable = geoData.regions.length > 0 || geoData.points.length > 0;
	// The chart reports loading or a failed states file itself, with a retry.
	const isWaitingForStates =
		geoData.location?.kind === LocationKind.Subdivision &&
		Boolean(statesCountry) &&
		!subdivisions;

	if (!isDrawable && emptyMessage && !isWaitingForStates) {
		return (
			<PanelMessage
				icon={<Earth size={18} />}
				title={emptyMessage.title}
				description={emptyMessage.description}
				data-testid="geo-map-empty-message"
			/>
		);
	}
	if (geoData.totalRows === 0) {
		return <NoData isFetching={isFetching} onRetry={refetch} panel={panel} />;
	}
	return (
		<GeoMap
			data={regions}
			points={points}
			view={map?.view ?? 'world'}
			projection={map?.projection ?? 'mercator'}
			country={country}
			layer={geoData.layer}
			colors={colors}
			bubbleRadius={bubbleRadius}
			formatValue={formatValue}
			valueLabel={
				colorColumn ? (labels[colorColumn.id] ?? colorColumn.name) : undefined
			}
			sizeMetric={sizeMetric}
			showLabels={chartAppearance?.labels ?? true}
			colorKeys={colorKeys}
			legendPosition={resolveLegendPosition(spec.legend?.position)}
			tooltipActions={hasPlaceActions ? tooltipActions : undefined}
			tooltipHint={hasPlaceActions ? DRILLDOWN_HINT : undefined}
			isDarkMode={isDarkMode}
		/>
	);
}
