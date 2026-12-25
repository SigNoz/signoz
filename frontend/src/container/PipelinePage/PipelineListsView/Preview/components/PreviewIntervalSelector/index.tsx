import { Select, SelectItemKind } from '@signozhq/ui/select';
import { RelativeDurationOptions } from 'container/TopNav/DateTimeSelectionV2/constants';
import { Time } from 'container/TopNav/DateTimeSelectionV2/types';
import { TagFilter } from 'types/api/queryBuilder/queryBuilderData';

import LogsCountInInterval from './components/LogsCountInInterval';

import './styles.scss';

function PreviewIntervalSelector({
	previewFilter,
	value,
	onChange,
}: PreviewIntervalSelectorProps): JSX.Element {
	const onSelectInterval = (interval: string | undefined): void => {
		const option = RelativeDurationOptions.find(
			(option) => option.value === interval,
		);
		if (option) {
			onChange(option.value);
		}
	};

	const isEmptyFilter = (previewFilter?.items?.length || 0) < 1;

	return (
		<div className="logs-filter-preview-time-interval-summary">
			{!isEmptyFilter && (
				<LogsCountInInterval filter={previewFilter} timeInterval={value} />
			)}
			<div>
				<Select
					aria-label="Preview interval"
					placeholder=""
					items={RelativeDurationOptions.map(({ value, label }) => ({
						type: SelectItemKind.Item,
						value,
						label,
					}))}
					value={value}
					onChange={onSelectInterval}
				/>
			</div>
		</div>
	);
}

interface PreviewIntervalSelectorProps {
	value: Time;
	onChange: (interval: Time) => void;
	previewFilter: TagFilter;
}

export default PreviewIntervalSelector;
