import { SelectOption } from 'types/common/select';

export type OperatorsSelectProps = {
	operators: SelectOption<string, string>[];
	onChange: (value: string) => void;
	value: string;
	'data-testid'?: string;
};
