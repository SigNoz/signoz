import type { ColumnFilterDropdownProps } from 'components/ResizeTable';

export interface FilterDropdownExtendsProps {
	placeholder: string;
	filterKey: string;
	confirm: ColumnFilterDropdownProps['confirm'];
	setSelectedKeys: ColumnFilterDropdownProps['setSelectedKeys'];
	selectedKeys: ColumnFilterDropdownProps['selectedKeys'];
}
