import { RuletypesRowMatchDTO } from 'api/generated/services/sigNoz.schemas';
import { Select, Tooltip } from 'antd';

import { THRESHOLD_ROWS_OPTIONS } from '../context/constants';

interface RowsSelectProps {
	value: RuletypesRowMatchDTO;
	onChange: (rows: RuletypesRowMatchDTO) => void;
}

const OPTIONS = THRESHOLD_ROWS_OPTIONS.map((option) => ({
	value: option.value,
	label: (
		<Tooltip title={option.description} placement="left">
			<span style={{ display: 'block', width: '100%' }}>{option.label}</span>
		</Tooltip>
	),
}));

function RowsSelect({ value, onChange }: RowsSelectProps): JSX.Element {
	return (
		<Select
			value={value}
			onChange={onChange}
			style={{ width: 180 }}
			options={OPTIONS}
			data-testid="alert-threshold-rows-select"
		/>
	);
}

export default RowsSelect;
