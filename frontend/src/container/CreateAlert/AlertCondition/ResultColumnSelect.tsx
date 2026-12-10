import { useMemo } from 'react';
import { Input } from '@signozhq/ui/input';
import { Select } from 'antd';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { EQueryType } from 'types/common/dashboard';

import { deriveResultColumns } from './resultColumns';

interface ResultColumnSelectProps {
	value: string;
	onChange: (columnName: string) => void;
}

function ResultColumnSelect({
	value,
	onChange,
}: ResultColumnSelectProps): JSX.Element {
	const { currentQuery } = useQueryBuilder();
	const options = useMemo(
		() => deriveResultColumns(currentQuery),
		[currentQuery],
	);

	// a ClickHouse result's columns are only known once the query runs
	if (currentQuery.queryType === EQueryType.CLICKHOUSE) {
		return (
			<Input
				value={value}
				placeholder="Column name"
				width={180}
				onChange={(e): void => onChange(e.target.value)}
				testId="alert-threshold-column-input"
			/>
		);
	}

	return (
		<Select
			value={value || undefined}
			placeholder="Select column"
			onChange={onChange}
			style={{ width: 180 }}
			options={options}
			data-testid="alert-threshold-column-select"
		/>
	);
}

export default ResultColumnSelect;
