import cx from 'classnames';
import { Typography } from '@signozhq/ui/typography';

import type { TooltipRow } from './model';

import Styles from './ChartTooltip.module.scss';

/** One row: a marker and dashed rule in the row's colour when it has one, else a plain pair. */
export default function TooltipRowView({
	row,
}: {
	row: TooltipRow;
}): JSX.Element {
	const weight = row.active ? 'bold' : 'regular';
	return (
		<div
			className={cx(Styles.row, {
				[Styles.rowActive]: row.active,
				[Styles.rowMuted]: row.muted,
			})}
			style={{ color: row.color }}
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
			<span className={Styles.rowLabel} title={row.label}>
				<Typography
					variant="code"
					size="small"
					weight={weight}
					color="inherit"
					as="span"
					display="block"
					textOverflow="wrap"
				>
					{row.label}
				</Typography>
			</span>
			<span className={row.color ? Styles.rowSeparator : Styles.rowGap} />
			<span className={Styles.rowValue}>
				<Typography
					variant="code"
					size="small"
					weight={weight}
					color="inherit"
					as="span"
					display="block"
					textOverflow="ellipsis"
					align="end"
					tabularNumbers
				>
					{row.value}
				</Typography>
			</span>
			{row.extra != null && (
				<span className={Styles.rowExtra} data-testid="chart-tooltip-row-extra">
					<Typography
						variant="code"
						size="small"
						weight="regular"
						color="secondary"
						as="span"
						display="block"
						textOverflow="ellipsis"
						align="end"
						tabularNumbers
					>
						{row.extra}
					</Typography>
				</span>
			)}
		</div>
	);
}
