import { Select } from 'antd';
import cx from 'classnames';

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
			<Select
				showSearch
				className={cx(styles.select, styles.selectNarrow)}
				placeholder="Updated"
				value={updated}
				options={UPDATED_OPTIONS}
				optionFilterProp="label"
				data-testid={`${testIdPrefix}-filter-updated`}
				disabled={disabled}
				onChange={(value): void => onUpdatedChange(value as UpdatedWindow)}
			/>
		</div>
	);
}

export default FilterChips;
