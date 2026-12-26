import {
	Combobox,
	ComboboxItemKind,
	type ComboboxItemType,
} from '@signozhq/ui/combobox';

import { TIMEZONE_DATA } from '../../EvaluationSettings/constants';

const TIMEZONE_ITEMS: ComboboxItemType[] = TIMEZONE_DATA.map((timezone) => ({
	...timezone,
	type: ComboboxItemKind.Item,
}));

interface TimezoneSelectProps {
	value: string;
	onChange: (value: string) => void;
	width?: number | string;
	testId?: string;
}

function TimezoneSelect({
	value,
	onChange,
	width,
	testId,
}: TimezoneSelectProps): JSX.Element {
	return (
		<Combobox
			nullable
			virtualized
			items={TIMEZONE_ITEMS}
			value={value || null}
			onChange={(nextValue): void => {
				if (nextValue) {
					onChange(nextValue);
				}
			}}
			aria-label="Timezone"
			placeholder="Select timezone"
			searchInputProps={{ placeholder: 'Search timezones' }}
			width={width}
			testId={testId}
		/>
	);
}

export default TimezoneSelect;
