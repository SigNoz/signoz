import { Button } from '@signozhq/ui/button';
import { ColorPicker } from '@signozhq/ui/color-picker';

import styles from './LegendColors.module.scss';

interface LegendColorRowProps {
	label: string;
	/** Effective color shown in the swatch (override or auto). */
	color: string;
	/** True when the series has an explicit override (enables Reset). */
	isOverridden: boolean;
	onChange: (hex: string) => void;
	onReset: () => void;
}

/**
 * One series row in the legend-colors list: a ColorPicker swatch trigger, the
 * series label, and a Reset action shown only when the color is overridden. `onChange`
 * fires on commit (`onAfterChange`) so dragging the picker doesn't churn the spec.
 */
function LegendColorRow({
	label,
	color,
	isOverridden,
	onChange,
	onReset,
}: LegendColorRowProps): JSX.Element {
	return (
		<div className={styles.row}>
			<ColorPicker
				nativeButton
				side="bottom"
				align="start"
				value={color}
				onAfterChange={(next): void => {
					if (next) {
						onChange(next);
					}
				}}
				testId={`legend-color-${label}`}
			>
				<button type="button" className={styles.trigger}>
					<span className={styles.swatch} style={{ backgroundColor: color }} />
					<span className={styles.label} title={label}>
						{label}
					</span>
				</button>
			</ColorPicker>
			{isOverridden && (
				<Button
					size="sm"
					color="secondary"
					variant="ghost"
					onClick={onReset}
					testId={`legend-color-reset-${label}`}
				>
					Reset
				</Button>
			)}
		</div>
	);
}

export default LegendColorRow;
