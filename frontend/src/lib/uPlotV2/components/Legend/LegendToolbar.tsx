import { ChangeEvent, useCallback } from 'react';
import cx from 'classnames';
import { Button } from '@signozhq/ui/button';
import { Input } from '@signozhq/ui/input';
import { Search, X } from '@signozhq/icons';

import { LegendPosition } from '../types';

import styles from './LegendToolbar.module.scss';

export interface LegendToolbarProps {
	visibleCount: number;
	totalCount: number;
	/** Layout only: the column stacks, the bottom row does not. */
	position: LegendPosition;
	filterQuery: string;
	onFilterQueryChange: (query: string) => void;
	itemLabel: string;
}

/** Legend chrome: the series search box and the "Showing N of M" readout. */
export default function LegendToolbar({
	visibleCount,
	totalCount,
	position,
	filterQuery,
	onFilterQueryChange,
	itemLabel,
}: LegendToolbarProps): JSX.Element {
	const handleFilterChange = useCallback(
		(event: ChangeEvent<HTMLInputElement>): void =>
			onFilterQueryChange(event.target.value),
		[onFilterQueryChange],
	);

	const searchProps = {
		prefix: <Search size={12} className={styles.searchIcon} />,
		suffix: filterQuery ? (
			<Button
				variant="ghost"
				color="secondary"
				size="sm"
				icon
				aria-label="Clear search"
				onClick={(): void => onFilterQueryChange('')}
			>
				<X size={12} />
			</Button>
		) : undefined,
		placeholder: 'Search...',
		value: filterQuery,
		onChange: handleFilterChange,
		testId: 'legend-search-input',
	};

	const status = (
		<span
			className={cx(styles.status, {
				[styles.statusInline]: position !== LegendPosition.RIGHT,
			})}
			aria-live="polite"
			data-testid="legend-status"
		>
			{`Showing ${visibleCount} of ${totalCount} ${itemLabel}`}
		</span>
	);

	if (position === LegendPosition.RIGHT) {
		return (
			<>
				<div className={styles.searchContainer}>
					<Input {...searchProps} />
				</div>
				<div className={styles.toolbar}>{status}</div>
			</>
		);
	}

	return (
		<div className={styles.inlineToolbar}>
			<div className={styles.search}>
				<Input {...searchProps} size="sm" />
			</div>
			{status}
		</div>
	);
}
