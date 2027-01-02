import type { FilterDropdownProps } from 'antd/es/table/interface';
import type { Order, OrderBy } from 'types/api/errors/getAll';
import type { TagFilter } from 'types/api/queryBuilder/queryBuilderData';

export interface FilterDropdownExtendsProps {
	placeholder: string;
	filterKey: string;
	confirm: FilterDropdownProps['confirm'];
	setSelectedKeys: FilterDropdownProps['setSelectedKeys'];
	selectedKeys: FilterDropdownProps['selectedKeys'];
}

export interface UseExceptionsListAssistantContextArgs {
	filters: TagFilter | undefined;
	/** Column searches; the list matches any value that contains them. */
	exceptionType: string;
	serviceName: string;
	orderBy: OrderBy;
	order: Order;
	page: number;
	pageSize: number;
}
