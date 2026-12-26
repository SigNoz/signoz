import {
	type ComponentPropsWithoutRef,
	forwardRef,
	type KeyboardEvent,
	type MouseEvent,
} from 'react';
import { X } from '@signozhq/icons';
import cx from 'classnames';

import styles from './SelectChip.module.scss';

interface SelectChipProps extends Omit<
	ComponentPropsWithoutRef<'span'>,
	'children'
> {
	label: string;
	onRemove: () => void;
	/** Runs on the press that starts a removal, before the click that ends it. */
	onRemovePress?: () => void;
	/** Holds the keyboard focus among the chips. */
	isActive?: boolean;
	/** Part of the range that copy, cut and delete act on. */
	isSelected?: boolean;
}

const SelectChip = forwardRef<HTMLSpanElement, SelectChipProps>(
	(
		{
			label,
			onRemove,
			onRemovePress,
			isActive = false,
			isSelected = false,
			className,
			...props
		},
		ref,
	) => {
		const handleMouseDown = (event: MouseEvent): void => {
			event.preventDefault();
			event.stopPropagation();
			onRemovePress?.();
		};

		const handleKeyDown = (event: KeyboardEvent): void => {
			if (event.key === 'Enter' || event.key === ' ') {
				event.stopPropagation();
			}
		};

		return (
			<span
				{...props}
				ref={ref}
				className={cx(
					styles.chip,
					{ [styles.isActive]: isActive, [styles.isSelected]: isSelected },
					className,
				)}
				data-active={isActive || undefined}
				data-selected={isSelected || undefined}
			>
				<span className={styles.label}>{label}</span>
				<button
					type="button"
					className={styles.remove}
					aria-label={`Remove tag ${label}`}
					onMouseDown={handleMouseDown}
					onKeyDown={handleKeyDown}
					onClick={onRemove}
				>
					<X size={10} />
				</button>
			</span>
		);
	},
);

SelectChip.displayName = 'SelectChip';

export default SelectChip;
