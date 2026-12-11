import type { SelectProps } from 'antd';
import type { LinkAccess } from 'lib/authz/hooks/useLinkPickerAccess/types';

export type AuthZSelectOption = LinkAccess & {
	value: string;
	label: string;
	testId: string;
};

export type AuthZSelectProps = Omit<
	SelectProps<string[]>,
	'options' | 'optionRender' | 'optionLabelProp' | 'mode'
> & {
	options: AuthZSelectOption[];
};
