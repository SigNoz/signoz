import { useMemo } from 'react';
import cx from 'classnames';
import type { Timezone } from 'components/CustomTimePicker/timezoneUtils';
import { useTimezone } from 'providers/Timezone';
import type uPlot from 'uplot';
import { formatTimestampOmittingTodaysDate } from 'utils/timeUtils';

import type { ExtendedSeries } from '../../../../config/types';
import { formatTooltipWindow, resolveTooltipWindow } from '../../utils';
import TooltipPinnedBadge from '../TooltipPinnedBadge/TooltipPinnedBadge';

import Styles from './TooltipHeader.module.scss';

interface TooltipHeaderProps {
	uPlotInstance: uPlot;
	timezone?: Timezone;
	showTooltipHeader: boolean;
	isPinned: boolean;
	headerRowClassName?: string;
	/** Names the point alone, in this format, instead of the window it covers. */
	dateFormat?: string;
}

/** The window the hovered point covers, with its partial and pinned marks. */
export default function TooltipHeader({
	uPlotInstance,
	timezone,
	showTooltipHeader,
	isPinned,
	headerRowClassName,
	dateFormat,
}: TooltipHeaderProps): JSX.Element | null {
	const { timezone: userTimezone } = useTimezone();
	const resolvedTimezone = timezone?.value ?? userTimezone.value;

	const header = useMemo(() => {
		if (!showTooltipHeader) {
			return null;
		}
		const cursorIdx = uPlotInstance.cursor.idx;
		if (cursorIdx == null) {
			return null;
		}
		const timestamps = uPlotInstance.data[0];
		const window = timestamps
			? resolveTooltipWindow(timestamps, cursorIdx)
			: null;
		if (!window) {
			return null;
		}
		return {
			title: dateFormat
				? formatTimestampOmittingTodaysDate(
						window.start * 1000,
						resolvedTimezone,
						dateFormat,
					)
				: formatTooltipWindow(window.start, window.end, resolvedTimezone),
			isPartial: (uPlotInstance.series ?? []).some(
				(series: ExtendedSeries) =>
					series.show && series.partialTimestamps?.has(window.start),
			),
		};
	}, [
		resolvedTimezone,
		uPlotInstance.data,
		uPlotInstance.series,
		uPlotInstance.cursor.idx,
		showTooltipHeader,
		dateFormat,
	]);

	if (!header) {
		return null;
	}

	return (
		<div
			className={cx(Styles.headerRow, headerRowClassName)}
			data-testid="uplot-tooltip-header-container"
		>
			<span className={Styles.window}>{header.title}</span>
			{(header.isPartial || isPinned) && (
				<span className={Styles.headerEnd}>
					{header.isPartial && (
						<span
							className={Styles.partialLabel}
							data-testid="uplot-tooltip-header-partial"
						>
							(partial)
						</span>
					)}
					{isPinned && <TooltipPinnedBadge />}
				</span>
			)}
		</div>
	);
}
