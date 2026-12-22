import { themeColors } from 'constants/theme';
import type { PieSlice } from 'lib/visualization/charts/types';
import getLabelName from 'lib/getLabelName';
import { sortByMeanDesc } from 'lib/visualization/charts/utils/sortByMeanDesc';
import { generateColor } from 'lib/uPlotLib/utils/generateColor';
import type { PanelTable } from 'pages/DashboardPage/DashboardContainer/queryV5/types';

export interface PreparePieDataArgs {
	/** Scalar tables from the V5 response (see `prepareScalarTables`). */
	tables: PanelTable[];
	/** Per-label colour overrides from `spec.legend.customColors`. */
	customColors?: Record<string, string> | null;
	isDarkMode: boolean;
}

/**
 * One pie slice per (row × value column); column name labels slices when a query has several value columns.
 * Slices are ordered largest first, ties by label: row order on the wire is not stable across refreshes.
 */
export function preparePieData({
	tables,
	customColors,
	isDarkMode,
}: PreparePieDataArgs): PieSlice[] {
	const colorMap = isDarkMode
		? themeColors.chartcolors
		: themeColors.lightModeColor;

	const slices: PieSlice[] = [];
	tables.forEach((table) => {
		const valueColumns = table.columns.filter((column) => column.isValueColumn);
		if (valueColumns.length === 0) {
			return;
		}
		const labelColumns = table.columns.filter((column) => !column.isValueColumn);
		const hasMultipleValueColumns = valueColumns.length > 1;

		table.rows.forEach((row) => {
			const groupLabel = labelColumns
				.map((column) => row.data[column.id || column.name])
				.filter((part) => part != null)
				.map(String)
				.join(', ');

			// Group-by key→value, keyed by field name for drilldown filters (`enrichPieClick`).
			const labels: Record<string, string> = {};
			labelColumns.forEach((column) => {
				const value = row.data[column.id || column.name];
				if (value != null) {
					labels[column.name] = String(value as string | number);
				}
			});

			valueColumns.forEach((column) => {
				let label: string;
				if (hasMultipleValueColumns) {
					label = groupLabel ? `${groupLabel} · ${column.name}` : column.name;
				} else {
					// V1 parity: serialise group-by labels as `{key="value"}`.
					label = getLabelName(labels, table.queryName || '', table.legend || '');
				}

				const color = customColors?.[label] ?? generateColor(label, colorMap);
				slices.push({
					label,
					value: Number(row.data[column.id || column.name]),
					color,
					queryName: column.queryName,
					labels,
				});
			});
		});
	});

	return sortByMeanDesc(
		slices.filter((slice) => Number.isFinite(slice.value) && slice.value > 0),
		{ getValues: (slice) => [slice.value], getKey: (slice) => slice.label },
	);
}
