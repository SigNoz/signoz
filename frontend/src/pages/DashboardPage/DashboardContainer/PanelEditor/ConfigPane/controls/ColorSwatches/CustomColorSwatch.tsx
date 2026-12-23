import type { ReactNode } from 'react';
import { ColorPicker } from '@signozhq/ui/color-picker';
import { Tooltip } from '@signozhq/ui/tooltip';
import cx from 'classnames';

import { toHexColor } from './utils';

import styles from './ColorSwatches.module.scss';

interface CustomColorSwatchProps {
	testId: string;
	value: string | undefined;
	initial: string;
	onChange: (hex: string) => void;
	pickerFooter?: (hex: string) => ReactNode;
}

function CustomColorSwatch({
	testId,
	value,
	initial,
	onChange,
	pickerFooter,
}: CustomColorSwatchProps): JSX.Element {
	const color = toHexColor(value ?? initial);
	const title = value ? `Custom ${value.toUpperCase()}` : 'Custom color';

	return (
		<Tooltip title={title}>
			<span className={styles.customAnchor}>
				<ColorPicker
					nativeButton
					side="bottom"
					align="start"
					value={color}
					footer={pickerFooter}
					onAfterChange={(next): void => {
						if (next) {
							onChange(next);
						}
					}}
					testId={testId}
				>
					<button
						type="button"
						aria-label={title}
						aria-pressed={value !== undefined}
						className={cx(styles.swatch, styles.custom, {
							[styles.selected]: value !== undefined,
						})}
					/>
				</ColorPicker>
			</span>
		</Tooltip>
	);
}

export default CustomColorSwatch;
