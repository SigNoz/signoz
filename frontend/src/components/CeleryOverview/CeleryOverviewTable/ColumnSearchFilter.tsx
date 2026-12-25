import { useState } from 'react';
import { Color } from '@signozhq/design-tokens';
import { Search } from '@signozhq/icons';
import { usePopoverHandle } from '@signozhq/ui/popover';
import { Button, Input } from 'antd';
import ColumnHeaderFilter from 'components/TanStackTableView/ColumnHeaderFilter';
import Flex from 'periscope/components/Flex/Flex';
import Space from 'periscope/components/Space/Space';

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
					className={styles.filterInput}
					placeholder={`Search ${columnId}`}
					data-testid={`mq-overview-filter-${columnId}-input`}
					value={draft}
					onChange={(e): void => setDraft(e.target.value)}
					onPressEnter={handleSearch}
				/>
				<Space>
					<Button type="primary" size="small" onClick={handleSearch}>
						<Flex align="center" gap={4}>
							<Search size="md" />
							Search
						</Flex>
					</Button>
					<Button
						size="small"
						className={styles.reset}
						onClick={(): void => {
							popover.close();
							onReset();
						}}
					>
						Reset
					</Button>
					<Button
						type="link"
						size="small"
						onClick={(): void => {
							popover.close();
							applyDraft();
						}}
					>
						close
					</Button>
				</Space>
			</div>
		</ColumnHeaderFilter>
	);
}
