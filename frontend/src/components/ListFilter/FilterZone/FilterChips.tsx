import { Select } from '@signozhq/ui/select';

import type { UpdatedWindow } from '../dsl/types';
import type { CreatedByFilter } from '../types';
import { UPDATED_OPTIONS } from './constants';
import MultiSelectFilter from './MultiSelectFilter';

import styles from './FilterZone.module.scss';

interface Props {
	// Omitted when the entity has no creator, which drops the chip.
	createdBy?: CreatedByFilter;
	updated: UpdatedWindow;
	onUpdatedChange: (window: UpdatedWindow) => void;
	// Run the staged draft — fired when a dropdown closes.
	onApply: () => void;
	// Ids: `${testIdPrefix}-filter-created-by`, `-filter-updated`.
	testIdPrefix: string;
	disabled?: boolean;
}

function FilterChips({
	createdBy,
	updated,
	onUpdatedChange,
	onApply,
	testIdPrefix,
	disabled = false,
}: Props): JSX.Element {
	const runOnClose = (open: boolean): void => {
		if (!open) {
			onApply();
		}
	};

	return (
		<div className={styles.chips}>
			{createdBy && (
				<MultiSelectFilter
					value={createdBy.value}
					options={createdBy.options.map((o) => ({
						value: o.email,
						label: o.label,
					}))}
					placeholder="Created by"
					testId={`${testIdPrefix}-filter-created-by`}
					disabled={disabled}
					onChange={createdBy.onChange}
					onCommit={createdBy.onCommit}
					onDropdownVisibleChange={runOnClose}
					searchValue={createdBy.searchValue}
					onSearch={createdBy.onSearch}
					loading={createdBy.isLoading}
				/>
			)}
			<div className={styles.updated}>
				<Select
					aria-label="Updated"
					placeholder="Updated"
					value={updated}
					items={UPDATED_OPTIONS}
					testId={`${testIdPrefix}-filter-updated`}
					disabled={disabled}
					disabledTooltip={undefined}
					onChange={(value): void => {
						const option = UPDATED_OPTIONS.find((item) => item.value === value);
						if (option) {
							onUpdatedChange(option.value);
						}
					}}
					width="100%"
				/>
			</div>
		</div>
	);
}

export default FilterChips;
