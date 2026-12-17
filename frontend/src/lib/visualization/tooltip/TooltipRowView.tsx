import cx from 'classnames';

import type { TooltipRow } from './model';

import Styles from './ChartTooltip.module.scss';

/** One row: a marker and dashed rule in the row's colour when it has one, else a plain pair. */
export default function TooltipRowView({
	row,
}: {
	row: TooltipRow;
}): JSX.Element {
	return (
		<div
			className={cx(Styles.row, {
				[Styles.rowActive]: row.active,
				[Styles.rowMuted]: row.muted,
			})}
			data-active={row.active === true}
			data-testid="chart-tooltip-row"
		>
			{row.color && (
				<span
					className={Styles.marker}
					style={{ backgroundColor: row.color, borderColor: row.color }}
					data-is-legend-marker={true}
				/>
			)}
			<span
				className={Styles.rowLabel}
				style={{ color: row.color }}
				title={row.label}
			>
				{row.label}
			</span>
			{row.color ? (
				<span className={Styles.rowSeparator} style={{ borderColor: row.color }} />
			) : (
				<span className={Styles.rowGap} />
			)}
			<span className={Styles.rowValue} style={{ color: row.color }}>
				{row.value}
			</span>
			{row.extra != null && (
				<span className={Styles.rowExtra} data-testid="chart-tooltip-row-extra">
					{row.extra}
				</span>
			)}
		</div>
	);
}
