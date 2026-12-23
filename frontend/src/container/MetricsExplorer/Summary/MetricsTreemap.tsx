import { useCallback, useMemo } from 'react';
import { useWindowSize } from 'react-use';
import { Group } from '@visx/group';
import { Treemap } from '@visx/hierarchy';
import { Select, SelectItemKind } from '@signozhq/ui/select';
import { Skeleton } from '@signozhq/ui/skeleton';
import { Tooltip } from '@signozhq/ui/tooltip';
import Empty from 'periscope/components/Empty/Empty';
import { Typography } from '@signozhq/ui/typography';
import { MetricsexplorertypesTreemapModeDTO } from 'api/generated/services/sigNoz.schemas';
import ErrorInPlace from 'components/ErrorInPlace/ErrorInPlace';
import { HierarchyNode, stratify, treemapBinary } from 'd3-hierarchy';
import { Info } from '@signozhq/icons';

import {
	TREEMAP_HEIGHT,
	TREEMAP_MARGINS,
	TREEMAP_SQUARE_PADDING,
	TREEMAP_VIEW_OPTIONS,
} from './constants';
import {
	MetricsTreemapInternalProps,
	MetricsTreemapProps,
	TreemapTile,
} from './types';
import {
	getTreemapTileStyle,
	getTreemapTileTextStyle,
	transformTreemapData,
} from './utils';

function MetricsTreemapInternal({
	isLoading,
	isError,
	error,
	data,
	viewType,
	openMetricDetails,
}: MetricsTreemapInternalProps): JSX.Element {
	const { width: windowWidth } = useWindowSize();

	const treemapWidth = useMemo(
		() =>
			Math.max(
				windowWidth - TREEMAP_MARGINS.LEFT - TREEMAP_MARGINS.RIGHT - 70,
				300,
			),
		[windowWidth],
	);

	const treemapData = useMemo(() => {
		const extracedTreemapData =
			(viewType === MetricsexplorertypesTreemapModeDTO.timeseries
				? data?.timeseries
				: data?.samples) || [];
		return transformTreemapData(extracedTreemapData, viewType);
	}, [data, viewType]);

	const transformedTreemapData = stratify<TreemapTile>()
		.id((d) => d.id)
		.parentId((d) => d.parent)(treemapData)
		.sum((d) => d.size ?? 0);

	const xMax = treemapWidth - TREEMAP_MARGINS.LEFT - TREEMAP_MARGINS.RIGHT;
	const yMax = TREEMAP_HEIGHT - TREEMAP_MARGINS.TOP - TREEMAP_MARGINS.BOTTOM;

	const treemapStylesWithoutPadding = useMemo(
		() => ({
			width: treemapWidth,
			height: TREEMAP_HEIGHT,
		}),
		[treemapWidth],
	);

	const treemapStylesWithPadding = useMemo(
		() => ({
			width: treemapWidth,
			height: TREEMAP_HEIGHT,
			paddingTop: 30,
		}),
		[treemapWidth],
	);

	const treemapTileStyle = useCallback(
		(node: HierarchyNode<TreemapTile>) => ({
			...getTreemapTileStyle(node.data),
			...getTreemapTileTextStyle(),
		}),
		[],
	);

	if (isLoading) {
		return (
			<div data-testid="metrics-treemap-loading-state">
				<div style={treemapStylesWithoutPadding}>
					<Skeleton />
				</div>
			</div>
		);
	}

	if (isError && error) {
		return <ErrorInPlace error={error} />;
	}

	if (isError) {
		return (
			<Empty
				description="Error fetching metrics. If the problem persists, please contact support."
				data-testid="metrics-treemap-error-state"
				style={treemapStylesWithPadding}
			/>
		);
	}

	if (!data || !data?.[viewType]?.length) {
		return (
			<Empty
				description="No metrics found"
				data-testid="metrics-treemap-empty-state"
				style={treemapStylesWithPadding}
			/>
		);
	}

	return (
		<svg width={treemapWidth} height={TREEMAP_HEIGHT} className="metrics-treemap">
			<rect
				width={treemapWidth}
				height={TREEMAP_HEIGHT}
				rx={14}
				fill="transparent"
			/>
			<Treemap<TreemapTile>
				top={TREEMAP_MARGINS.TOP}
				root={transformedTreemapData}
				size={[xMax, yMax]}
				tile={treemapBinary}
				round
			>
				{(treemap): JSX.Element => (
					<Group>
						{treemap
							.descendants()
							.reverse()
							.map((node, i) => {
								const nodeWidth = node.x1 - node.x0 - TREEMAP_SQUARE_PADDING;
								const nodeHeight = node.y1 - node.y0 - TREEMAP_SQUARE_PADDING;
								if (nodeWidth < 0 || nodeHeight < 0) {
									return null;
								}
								return (
									<Group
										key={node.data.id || `node-${i}`}
										top={node.y0 + TREEMAP_MARGINS.TOP}
										left={node.x0 + TREEMAP_MARGINS.LEFT}
									>
										{node.depth > 0 && (
											<Tooltip
												title={`${node.data.id}: ${node.data.displayValue}%`}
												side="top"
											>
												<foreignObject
													data-testid={`metrics-treemap-tile-${node.data.id}`}
													width={nodeWidth}
													height={nodeHeight}
													onClick={(): void => openMetricDetails(node.data.id, 'treemap')}
												>
													<div style={treemapTileStyle(node)}>
														{`${node.data.displayValue}%`}
													</div>
												</foreignObject>
											</Tooltip>
										)}
									</Group>
								);
							})}
					</Group>
				)}
			</Treemap>
		</svg>
	);
}

function MetricsTreemap({
	viewType,
	data,
	isLoading,
	isError,
	error,
	openMetricDetails,
	setHeatmapView,
}: MetricsTreemapProps): JSX.Element {
	return (
		<div
			className="metrics-treemap-container"
			data-testid="metrics-treemap-container"
		>
			<div className="metrics-treemap-title">
				<div className="metrics-treemap-title-left">
					<Typography
						variant="label"
						size="large"
						weight="bold"
						color="inherit"
						as="h4"
						marginY={4}
						textOverflow="wrap"
					>
						Proportion View
					</Typography>
					<Tooltip
						title="The treemap displays the proportion of samples/timeseries in the selected time range. Each tile represents a unique metric, and its size indicates the percentage of samples/timeseries it contributes to the total."
						side="right"
					>
						<span>
							<Info size={16} />
						</span>
					</Tooltip>
				</div>
				<Select
					testId="metrics-treemap-view-select"
					placeholder="Select view"
					items={TREEMAP_VIEW_OPTIONS.map((option) => ({
						type: SelectItemKind.Item,
						value: option.value,
						label: option.label,
					}))}
					value={viewType}
					onChange={(value): void => {
						const option = TREEMAP_VIEW_OPTIONS.find((item) => item.value === value);
						if (option) {
							setHeatmapView(option.value);
						}
					}}
					disabled={isLoading}
					disabledTooltip={undefined}
					width={140}
				/>
			</div>
			<MetricsTreemapInternal
				isLoading={isLoading}
				isError={isError}
				error={error}
				data={data}
				viewType={viewType}
				openMetricDetails={openMetricDetails}
			/>
		</div>
	);
}

export default MetricsTreemap;
