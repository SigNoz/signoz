import {
	DashboardtypesLineStyleDTO,
	type DashboardtypesSecondaryAxisDTO,
	DashboardtypesSecondaryAxisSideDTO,
	DashboardtypesStackModeDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { PanelChartAppearanceSlice } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';

import { PREVIEW } from './axisPreviewConstants';
import {
	previewPath,
	previewPlot,
	previewSeries,
	previewTicks,
} from './axisPreview';

import styles from './AxesSection.module.scss';

interface SecondaryAxisPreviewProps {
	axis: DashboardtypesSecondaryAxisDTO;
	/** The panel's line settings the axis inherits from; unset draws plain lines (Bar). */
	panelAppearance?: PanelChartAppearanceSlice;
	/** Whether the kind stacks secondary axes; otherwise `axis.stack` is ignored. */
	isStackable: boolean;
}

const SERIES_COLORS = ['var(--bg-robin-500)', 'var(--bg-sienna-400)'];
const LABEL_INSET = 6;

/** A sketch of the axis as the chart would draw it: side, ticks, label, stacking and line look. */
function SecondaryAxisPreview({
	axis,
	panelAppearance,
	isStackable,
}: SecondaryAxisPreviewProps): JSX.Element {
	const isRight = axis.side !== DashboardtypesSecondaryAxisSideDTO.left;
	const ticks = previewTicks(axis, isStackable);
	const plot = previewPlot(ticks, !!axis.label);
	const axisX = isRight ? plot.right : plot.left;
	const primaryX = isRight ? plot.left : plot.right;
	const outward = isRight ? 1 : -1;
	const stack = isStackable
		? (axis.stack ?? DashboardtypesStackModeDTO.none)
		: DashboardtypesStackModeDTO.none;
	const isStacked = stack !== DashboardtypesStackModeDTO.none;
	const lineStyle =
		axis.chartAppearance?.lineStyle ?? panelAppearance?.lineStyle;
	const interpolation =
		axis.chartAppearance?.lineInterpolation ?? panelAppearance?.lineInterpolation;
	const labelX = isRight ? PREVIEW.width - LABEL_INSET : LABEL_INSET;
	const midY = (PREVIEW.plotTop + PREVIEW.plotBottom) / 2;
	const baseline = `L${plot.right} ${PREVIEW.plotBottom} L${plot.left} ${PREVIEW.plotBottom} Z`;

	return (
		<svg
			className={styles.preview}
			viewBox={`0 0 ${PREVIEW.width} ${PREVIEW.height}`}
			data-testid="secondary-axis-preview"
			aria-hidden
		>
			<line
				x1={primaryX}
				x2={primaryX}
				y1={PREVIEW.plotTop}
				y2={PREVIEW.plotBottom}
				className={styles.previewPrimaryAxis}
			/>
			<line
				x1={plot.left}
				x2={plot.right}
				y1={PREVIEW.plotBottom}
				y2={PREVIEW.plotBottom}
				className={styles.previewPrimaryAxis}
			/>
			{previewSeries(stack).map((shares, index) => {
				const path = previewPath(shares, interpolation, plot);
				return (
					<g key={SERIES_COLORS[index]} stroke={SERIES_COLORS[index]}>
						{isStacked && (
							<path
								d={`${path} ${baseline}`}
								fill={SERIES_COLORS[index]}
								opacity={0.18}
								stroke="none"
							/>
						)}
						<path
							d={path}
							fill="none"
							strokeWidth={1.6}
							strokeDasharray={
								lineStyle === DashboardtypesLineStyleDTO.dashed ? '5 4' : undefined
							}
						/>
					</g>
				);
			})}
			<line
				x1={axisX}
				x2={axisX}
				y1={PREVIEW.plotTop}
				y2={PREVIEW.plotBottom}
				className={styles.previewAxis}
			/>
			{ticks.map((tick) => (
				<g key={tick.y} className={styles.previewAxis}>
					<line
						x1={axisX}
						x2={axisX + outward * PREVIEW.tickLength}
						y1={tick.y}
						y2={tick.y}
					/>
					<text
						x={axisX + outward * (PREVIEW.tickLength + PREVIEW.tickTextGap)}
						y={tick.y}
						textAnchor={isRight ? 'start' : 'end'}
						dominantBaseline="middle"
					>
						{tick.text}
					</text>
				</g>
			))}
			{axis.label && (
				<text
					x={labelX}
					y={midY}
					textAnchor="middle"
					dominantBaseline="middle"
					transform={`rotate(${isRight ? 90 : -90} ${labelX} ${midY})`}
					className={styles.previewLabel}
				>
					{axis.label}
				</text>
			)}
		</svg>
	);
}

export default SecondaryAxisPreview;
