import type { CSSProperties } from 'react';
import cx from 'classnames';
import { Typography } from '@signozhq/ui/typography';

import type { TooltipRow } from './types';

import Styles from './ChartTooltip.module.scss';

interface RowStyle extends CSSProperties {
	'--series-color'?: string;
}

/** One row: a swatch in the row's colour, its label, and the value at the end. */
export default function TooltipRowView({
	row,
}: {
	row: TooltipRow<unknown>;
}): JSX.Element {
	const style: RowStyle = { '--series-color': row.color };
	return (
		<div
			className={cx(Styles.row, {
				[Styles.rowActive]: row.active,
				[Styles.rowMuted]: row.muted,
			})}
			style={style}
			data-active={row.active === true}
			data-testid="chart-tooltip-row"
		>
			<span className={Styles.rowStart}>
				{row.color && (
					<span className={Styles.swatch} data-is-legend-marker={true} />
				)}
				<span className={Styles.rowLabel} title={row.label}>
					<Typography
						variant="label"
						size="base"
						weight="medium"
						color="inherit"
						as="span"
						textOverflow="wrap"
					>
						{row.label}
					</Typography>
				</span>
			</span>
			<span className={Styles.rowEnd}>
				<Typography
					variant="label"
					size="base"
					weight="bold"
					color={row.muted ? 'secondary' : 'main'}
					as="span"
					display="block"
					textOverflow="ellipsis"
					tabularNumbers
				>
					{row.value}
				</Typography>
				{row.extra != null && (
					<span className={Styles.rowExtra} data-testid="chart-tooltip-row-extra">
						<Typography
							variant="label"
							size="base"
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
			</span>
		</div>
	);
}
