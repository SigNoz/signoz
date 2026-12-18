import type { ReactNode, SyntheticEvent } from 'react';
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
};

function ColumnHeaderFilter({
	label,
	isActive,
	children,
	testId,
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
				trigger={
					<Button
						type="button"
						variant="ghost"
						color="secondary"
						size="sm"
						icon
						aria-label={`Filter ${label}`}
					>
						<Filter size={14} className={cx(isActive && styles.activeIcon)} />
					</Button>
				}
			>
				{children}
			</Popover>
		</span>
	);
}

export default ColumnHeaderFilter;
