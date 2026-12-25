import { useState } from 'react';
import { Color } from '@signozhq/design-tokens';
import { Search } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Input } from '@signozhq/ui/input';
import { usePopoverHandle } from '@signozhq/ui/popover';
import ColumnHeaderFilter from 'components/TanStackTableView/ColumnHeaderFilter';

import styles from './CeleryOverviewTable.module.scss';

type ColumnSearchFilterProps = {
	columnId: string;
	value: string;
	/** Closing the popover filters this column only. */
	onClose: (value: string) => void;
	/** Search and Enter also fill the search across all columns. */
	onSearch: (value: string) => void;
	onReset: () => void;
};

export default function ColumnSearchFilter({
	columnId,
	value,
	onClose,
	onSearch,
	onReset,
}: ColumnSearchFilterProps): JSX.Element {
	const popover = usePopoverHandle();
	const [draft, setDraft] = useState(value);

	const applyDraft = (): void => {
		if (draft !== value) {
			onClose(draft);
		}
	};

	const handleOpenChange = (open: boolean): void => {
		if (open) {
			setDraft(value);
		} else {
			applyDraft();
		}
	};

	const handleSearch = (): void => {
		popover.close();
		onSearch(draft);
	};

	return (
		<ColumnHeaderFilter
			label={columnId}
			isActive={Boolean(value)}
			testId={`mq-overview-filter-${columnId}`}
			handle={popover}
			onOpenChange={handleOpenChange}
			icon={<Search color={value ? Color.BG_ROBIN_500 : undefined} size="md" />}
		>
			<div className={styles.filter} onKeyDown={(e): void => e.stopPropagation()}>
				<Input
					autoFocus
					placeholder={`Search ${columnId}`}
					testId={`mq-overview-filter-${columnId}-input`}
					value={draft}
					onChange={(e): void => setDraft(e.target.value)}
					onKeyDown={(e): void => {
						if (e.key === 'Enter') {
							handleSearch();
						}
					}}
				/>
				<div className={styles.filterActions}>
					<Button
						variant="solid"
						color="primary"
						size="sm"
						prefix={<Search size="md" />}
						onClick={handleSearch}
					>
						Search
					</Button>
					<Button
						variant="outlined"
						color="secondary"
						size="sm"
						onClick={(): void => {
							popover.close();
							onReset();
						}}
					>
						Reset
					</Button>
					<Button
						variant="link"
						color="primary"
						size="sm"
						onClick={(): void => {
							popover.close();
							applyDraft();
						}}
					>
						close
					</Button>
				</div>
			</div>
		</ColumnHeaderFilter>
	);
}
