import { useCallback, useMemo } from 'react';

import NoData from '../../components/NoData/NoData';
import PanelStyles from '../../panel.module.scss';
import type { PanelRendererProps } from '../../types/rendererProps';
import { resolveDecimalPrecision } from '../../utils/chartAppearance/resolvers';
import { resolveInteractionContext } from '../../interactions/resolveContext';
import { getBuilderQueries } from '../../utils/getBuilderQueries';
import { getPanelTimeRange } from '../../utils/getPanelTimeRange';
import { mapNumberThresholds } from '../NumberPanel/utils';

import TopList from './components/TopList/TopList';
import { LABEL_NAME_SEPARATOR, prepareTopListData } from './utils/prepareData';
import type { TopListRow } from './types';
import { ACCENT_COLOR, type RowColors } from './utils/rowDisplay';

function TopListPanelRenderer({
	panelId,
	panel,
	data,
	isFetching,
	refetch,
	interactions,
}: PanelRendererProps<'signoz/TopListPanel'>): JSX.Element {
	const spec = panel.spec.plugin.spec;

	const { rows, valueName, labelColumnNames } = useMemo(
		() => prepareTopListData(data),
		[data],
	);

	const thresholds = useMemo(
		() => mapNumberThresholds(spec.thresholds),
		[spec.thresholds],
	);

	const precision = useMemo(
		() => resolveDecimalPrecision(spec.formatting?.decimalPrecision),
		[spec.formatting?.decimalPrecision],
	);

	const builderQueries = useMemo(
		() => getBuilderQueries(panel.spec.queries || []),
		[panel.spec.queries],
	);

	const handleSelect = useCallback(
		(
			row: TopListRow,
			colors: RowColors,
			coordinates: { x: number; y: number },
		): void => {
			const context = resolveInteractionContext({
				panelId,
				queryName: row.queryName,
				builderQueries,
				labels: row.labels,
				missingKeys: row.missingLabels,
				timeRange: getPanelTimeRange(data.requestPayload),
				label: row.label,
				color: colors.barColor ?? ACCENT_COLOR,
			});
			if (context) {
				interactions?.openMenu(context, coordinates);
			}
		},
		[interactions, panelId, builderQueries, data.requestPayload],
	);

	return (
		<div
			data-testid="top-list-panel-renderer"
			className={PanelStyles.panelContainer}
		>
			{rows.length === 0 ? (
				<NoData isFetching={isFetching} onRetry={refetch} panel={panel} />
			) : (
				<TopList
					rows={rows}
					valueName={valueName}
					labelName={labelColumnNames.join(LABEL_NAME_SEPARATOR)}
					unit={spec.formatting?.unit}
					precision={precision}
					thresholds={thresholds}
					barColor={spec.appearance?.barColor ?? undefined}
					showRank={spec.appearance?.showRank}
					showShare={spec.appearance?.showShare}
					onSelect={interactions ? handleSelect : undefined}
				/>
			)}
		</div>
	);
}

export default TopListPanelRenderer;
