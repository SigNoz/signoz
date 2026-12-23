import type React from 'react';
import { Badge } from '@signozhq/ui/badge';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Table } from 'antd';
import NoResultsEmptyState from 'components/Alerts/NoResultsEmptyState/NoResultsEmptyState';
import type {
	TypesUserListOrderDTO,
	TypesUserListSortDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { ColumnsType, SortOrder } from 'antd/es/table/interface';
import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import type { MembersSort } from 'container/MembersSettings/types';
import {
	MemberStatus,
	toColumnSortOrder,
	toSortParams,
} from 'container/MembersSettings/utils';
import { useTimezone } from 'providers/Timezone';

import './MembersTable.styles.scss';

export interface MemberRow {
	id: string;
	name?: string;
	email: string;
	status: MemberStatus;
	joinedOn: string | null;
	updatedAt?: string | null;
}

interface MembersTableProps {
	data: MemberRow[];
	loading: boolean;
	total: number;
	currentPage: number;
	pageSize: number;
	// The list is narrowed past its default view, so an empty page is "no matches".
	isFiltered: boolean;
	onClearSearch: () => void;
	onPageChange: (page: number) => void;
	onRowClick?: (member: MemberRow) => void;
	sort: TypesUserListSortDTO;
	order: TypesUserListOrderDTO;
	onSortChange: (next: MembersSort) => void;
}

// No third "unsorted" click: the list always has a server sort.
const SORT_DIRECTIONS: SortOrder[] = ['ascend', 'descend', 'ascend'];

function NameEmailCell({
	name,
	email,
}: {
	name?: string;
	email: string;
}): JSX.Element {
	return (
		<div className="member-name-email-cell">
			{name && (
				<span className="member-name" title={name}>
					{name}
				</span>
			)}
			<Tooltip title={email}>
				<span className="member-email">{email}</span>
			</Tooltip>
		</div>
	);
}

function StatusBadge({ status }: { status: MemberRow['status'] }): JSX.Element {
	if (status === MemberStatus.Active) {
		return (
			<Badge color="success" variant="outlined">
				ACTIVE
			</Badge>
		);
	}
	if (status === MemberStatus.Deleted) {
		return (
			<Badge color="danger" variant="outlined">
				DELETED
			</Badge>
		);
	}

	if (status === MemberStatus.Invited) {
		return (
			<Badge color="warning" variant="outlined">
				INVITED
			</Badge>
		);
	}

	return (
		<Badge variant="solid" color="secondary">
			⎯
		</Badge>
	);
}

function MembersEmptyState(): JSX.Element {
	return (
		<div className="members-empty-state">
			<span
				className="members-empty-state__emoji"
				role="img"
				aria-label="monocle face"
			>
				🧐
			</span>
			<p className="members-empty-state__text">No members found</p>
		</div>
	);
}

function MembersTable({
	data,
	loading,
	total,
	currentPage,
	pageSize,
	isFiltered,
	onClearSearch,
	onPageChange,
	onRowClick,
	sort,
	order,
	onSortChange,
}: MembersTableProps): JSX.Element {
	const { formatTimezoneAdjustedTimestamp } = useTimezone();

	const formatJoinedOn = (date: string | null): string => {
		if (!date) {
			return '—';
		}
		const d = new Date(date);
		if (Number.isNaN(d.getTime())) {
			return '—';
		}
		return formatTimezoneAdjustedTimestamp(date, DATE_TIME_FORMATS.DASH_DATETIME);
	};

	const columns: ColumnsType<MemberRow> = [
		{
			title: 'Name / Email',
			dataIndex: 'name',
			key: 'name',
			sorter: true,
			sortOrder: toColumnSortOrder('name', sort, order),
			render: (_, record): JSX.Element => (
				<NameEmailCell name={record.name} email={record.email} />
			),
		},
		{
			title: 'Status',
			dataIndex: 'status',
			key: 'status',
			width: 100,
			align: 'right' as const,
			className: 'member-status-cell',
			render: (status: MemberRow['status']): JSX.Element => (
				<StatusBadge status={status} />
			),
		},
		{
			title: 'Joined On',
			dataIndex: 'joinedOn',
			key: 'joinedOn',
			width: 250,
			sorter: true,
			sortOrder: toColumnSortOrder('joinedOn', sort, order),
			align: 'right' as const,
			render: (joinedOn: string | null): JSX.Element => {
				const formatted = formatJoinedOn(joinedOn);
				const isDash = formatted === '—';
				return (
					<span className={isDash ? 'member-joined-dash' : 'member-joined-date'}>
						{formatted}
					</span>
				);
			},
		},
	];

	const showPaginationTotal = (_total: number, range: number[]): JSX.Element => (
		<>
			<span className="members-pagination-range">
				{range[0]} &#8212; {range[1]}
			</span>
			<span
				className="members-pagination-total"
				data-testid="members-pagination-total"
			>
				{' '}
				of {_total}
			</span>
		</>
	);

	return (
		<div className="members-table-wrapper">
			<Table<MemberRow>
				columns={columns}
				dataSource={data}
				rowKey="id"
				loading={loading}
				pagination={{
					current: currentPage,
					pageSize,
					total,
					showTotal: showPaginationTotal,
					showSizeChanger: false,
					onChange: onPageChange,
					className: 'members-table-pagination',
					hideOnSinglePage: true,
				}}
				rowClassName={(_, index): string =>
					index % 2 === 0 ? 'members-table-row--tinted' : ''
				}
				onRow={(record): React.HTMLAttributes<HTMLElement> => {
					const isClickable = !!onRowClick;
					return {
						onClick: (): void => {
							if (isClickable) {
								onRowClick(record);
							}
						},
						style: isClickable ? { cursor: 'pointer' } : undefined,
					};
				}}
				onChange={(_, __, sorter, extra): void => {
					if (extra.action !== 'sort' || Array.isArray(sorter)) {
						return;
					}
					onSortChange(toSortParams(sorter));
				}}
				sortDirections={SORT_DIRECTIONS}
				showSorterTooltip={false}
				locale={{
					emptyText: isFiltered ? (
						<NoResultsEmptyState
							title="No matching members"
							subtitle="No members match your search. Try adjusting your search criteria."
							onClear={onClearSearch}
							clearButtonText="Clear Search"
						/>
					) : (
						<MembersEmptyState />
					),
				}}
				className="members-table"
			/>
		</div>
	);
}

export default MembersTable;
