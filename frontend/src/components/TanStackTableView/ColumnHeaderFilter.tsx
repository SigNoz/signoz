import type {
	ComponentProps,
	ReactElement,
	ReactNode,
	SyntheticEvent,
} from 'react';
import { useCallback } from 'react';
import { Filter } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Popover } from '@signozhq/ui/popover';
import cx from 'classnames';

import styles from './ColumnHeaderFilter.module.scss';

type ColumnHeaderFilterProps = {
	/** Column name, used in the trigger's and the popover's accessible names. */
	label: string;
	isActive: boolean;
	/** Popover content, mounted only while the popover is open. */
	children: ReactNode;
	/** Lands on the trigger; the popup is `${testId}-popup` and the wrapper `${testId}-slot`. */
	testId: string;
	/** Replaces the funnel icon. */
	icon?: ReactElement;
	/** Closes the popover from inside it, see `usePopoverHandle`. */
	handle?: ComponentProps<typeof Popover>['handle'];
	onOpenChange?: (open: boolean) => void;
};

function ColumnHeaderFilter({
	label,
	isActive,
	children,
	testId,
	icon,
	handle,
	onOpenChange,
}: ColumnHeaderFilterProps): JSX.Element {
	// Events from the portalled popover bubble through React to the header cell.
	const stopPropagation = useCallback((event: SyntheticEvent): void => {
		event.stopPropagation();
	}, []);

	return (
		<span
			className={styles.columnHeaderFilter}
			onMouseDown={stopPropagation}
			onClick={stopPropagation}
			data-active={isActive}
			data-testid={`${testId}-slot`}
		>
			<Popover
				nativeButton
				side="bottom"
				align="end"
				width={280}
				maxHeight={360}
				aria-label={`Filter ${label}`}
				testId={testId}
				handle={handle}
				onOpenChange={onOpenChange}
				trigger={
					<Button
						type="button"
						variant="ghost"
						color="secondary"
						size="sm"
						icon
						aria-label={`Filter ${label}`}
					>
						{icon ?? (
							<Filter size={14} className={cx(isActive && styles.activeIcon)} />
						)}
					</Button>
				}
			>
				{children}
			</Popover>
		</span>
	);
}

export default ColumnHeaderFilter;
