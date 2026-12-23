import { Badge } from '@signozhq/ui/badge';
import { Button } from '@signozhq/ui/button';
import { Pagination } from '@signozhq/ui/pagination';
import { Tooltip } from '@signozhq/ui/tooltip';
import NoResultsEmptyState from 'components/Alerts/NoResultsEmptyState/NoResultsEmptyState';
import type {
	TypesUserListOrderDTO,
	TypesUserListSortDTO,
} from 'api/generated/services/sigNoz.schemas';
import TanStackTable from 'components/TanStackTableView';
import type {
	SortState,
	TableColumnDef,
} from 'components/TanStackTableView/types';
import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import type { MembersSort } from 'container/MembersSettings/types';
import {
	MemberStatus,
	toSortParams,
	toSortState,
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

const STATIC_COLUMN = {
	enableMove: false,
	enableResize: false,
	enableRemove: false,
	canBeHidden: false,
} as const;

const getMemberRowKey = (row: MemberRow): string => row.id;

function NameEmailCell({
	name,
	email,
}: {
	name?: string;
	email: string;
}): JSX.Element {
	return (
		<div className="member-name-email-cell">
			{/* A button, so the row opens from the keyboard: Enter and Space click it, and the click reaches the row. */}
			<Button
				variant="link"
				color="secondary"
				size="md"
				aria-label={`View member ${name || email}`}
			>
				{name || email}
			</Button>
			{name && (
				<Tooltip title={email}>
					<span className="member-email">{email}</span>
				</Tooltip>
			)}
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

	const columns: TableColumnDef<MemberRow>[] = [
		{
			...STATIC_COLUMN,
			id: 'name',
			header: (): JSX.Element => (
				<span className="members-table-header">Name / Email</span>
			),
			accessorKey: 'name',
			enableSort: true,
			width: { default: '100%' },
			cell: ({ row }): JSX.Element => (
				<NameEmailCell name={row.name} email={row.email} />
			),
		},
		{
			...STATIC_COLUMN,
			id: 'status',
			header: (): JSX.Element => (
				<span className="members-table-header">Status</span>
			),
			accessorKey: 'status',
			width: { fixed: 120 },
			cell: ({ row }): JSX.Element => <StatusBadge status={row.status} />,
		},
		{
			...STATIC_COLUMN,
			id: 'joinedOn',
			header: (): JSX.Element => (
				<span className="members-table-header">Joined On</span>
			),
			accessorKey: 'joinedOn',
			enableSort: true,
			width: { fixed: 250, ignoreLastColumnFill: true },
			cell: ({ row }): JSX.Element => {
				const formatted = formatJoinedOn(row.joinedOn);
				const isDash = formatted === '—';
				return (
					<span className={isDash ? 'member-joined-dash' : 'member-joined-date'}>
						{formatted}
					</span>
				);
			},
		},
	];

	const orderBy = toSortState(sort, order);

	// No third "unsorted" click: the list always has a server sort.
	const handleSort = (next: SortState | null): void => {
		const state: SortState | null =
			next ?? (orderBy && { columnName: orderBy.columnName, order: 'asc' });
		if (state) {
			onSortChange(toSortParams(state));
		}
	};

	const handleRowClick = (row: MemberRow): void => onRowClick?.(row);

	const rangeStart = (currentPage - 1) * pageSize + 1;
	const rangeEnd = Math.min(currentPage * pageSize, total);

	return (
		<div className="members-table-wrapper">
			<TanStackTable<MemberRow>
				columns={columns}
				data={data}
				isLoading={loading}
				getRowKey={getMemberRowKey}
				onRowClick={handleRowClick}
				orderBy={orderBy}
				onSort={handleSort}
				emptyContent={
					isFiltered ? (
						<NoResultsEmptyState
							title="No matching members"
							subtitle="No members match your search. Try adjusting your search criteria."
							onClear={onClearSearch}
							clearButtonText="Clear Search"
						/>
					) : (
						<MembersEmptyState />
					)
				}
				enableAlternatingRowColors
				disableVirtualScroll
				className="members-table"
			/>
			{total > pageSize && (
				<div className="members-table-pagination">
					<span className="members-table-pagination__total">
						<span className="members-pagination-range">
							{rangeStart} &#8212; {rangeEnd}
						</span>
						<span
							className="members-pagination-total"
							data-testid="members-pagination-total"
						>
							{' '}
							of {total}
						</span>
					</span>
					<Pagination
						testId="members-table-pagination"
						current={currentPage}
						pageSize={pageSize}
						total={total}
						showTotal={false}
						onPageChange={onPageChange}
					/>
				</div>
			)}
		</div>
	);
}

export default MembersTable;
