import { type ReactElement, useCallback, useMemo, useState } from 'react';
import { useQueryClient } from 'react-query';
import { Plus } from '@signozhq/icons';
import { invalidateListUsersV3 } from 'api/generated/services/users';
import EditMemberDrawer from 'components/EditMemberDrawer/EditMemberDrawer';
import ErrorInPlace from 'components/ErrorInPlace/ErrorInPlace';
import type { SuggestionSource } from 'components/ListFilter/dsl/types';
import FilterZone from 'components/ListFilter/FilterZone/FilterZone';
import InvalidQueryState from 'components/ListFilter/InvalidQueryState/InvalidQueryState';
import MembersTable, { MemberRow } from 'components/MembersTable/MembersTable';
import { useRecoverFromEmptyPage } from 'components/TanStackTableView';
import InviteMembersModal from 'container/MembersSettings/components/InviteMembersModal/InviteMembersModal';
import { useGetTenantLicense } from 'hooks/useGetTenantLicense';
import { AuthZGuardContent } from 'lib/authz/components/AuthZGuard/AuthZGuardContent';
import AuthZTooltip from 'lib/authz/components/AuthZTooltip/AuthZTooltip';
import {
	UserCreatePermission,
	UserListPermission,
} from 'lib/authz/hooks/useAuthZ/permissions/user.permissions';
import { useAuthZ } from 'lib/authz/hooks/useAuthZ/useAuthZ';
import { toAPIError } from 'utils/errorUtils';

import { MEMBERS_PAGE_SIZE } from './constants';
import { MEMBERS_DEFAULT_QUERY, MEMBERS_DSL_GRAMMAR } from './list.config';
import MembersStatusFilter from './MembersStatusFilter';
import type { MembersSort } from './utils';
import { useMembersData } from './useMembersData';
import { useMembersQueryParams } from './useMembersQueryParams';

import './MembersSettings.styles.scss';
import AuthZButton from '@/lib/authz/components/AuthZButton/AuthZButton';

function MembersSettings(): JSX.Element {
	const queryClient = useQueryClient();
	const { isCloudUser } = useGetTenantLicense();
	const {
		permissions: authzPermissions,
		isLoading: isAuthZLoading,
		error: authzError,
	} = useAuthZ([UserListPermission]);

	const [selectedMember, setSelectedMember] = useState<MemberRow | null>(null);
	// The list still loads when the permission check itself fails.
	const canListUsers =
		!!authzError || (authzPermissions?.[UserListPermission]?.isGranted ?? false);

	const {
		page,
		setPage,
		search,
		setSearch,
		sort,
		setSort,
		order,
		setOrder,
		isInviteOpen,
		setIsInviteOpen,
	} = useMembersQueryParams();

	const {
		members,
		total,
		reservedKeywords,
		isFetching,
		isError,
		error,
		queryError,
	} = useMembersData({
		query: search,
		page,
		sort,
		order,
		enabled: canListUsers,
	});
	const controlsDisabled = !canListUsers || isAuthZLoading;

	useRecoverFromEmptyPage({
		page,
		pageSize: MEMBERS_PAGE_SIZE,
		rowCount: members.length,
		total,
		isFetching: isFetching || isAuthZLoading,
		isDisabled: isError || Boolean(queryError) || !canListUsers,
		setPage,
	});

	const source = useMemo<SuggestionSource>(
		() => ({
			reservedKeys: reservedKeywords,
			dynamicKeys: [],
			valuesByKey: {},
			creatorEmails: [],
		}),
		[reservedKeywords],
	);

	const handleQueryChange = useCallback(
		(value: string): void => {
			void setSearch(value);
			void setPage(1);
		},
		[setSearch, setPage],
	);

	const handleClearSearch = useCallback((): void => {
		handleQueryChange(MEMBERS_DEFAULT_QUERY);
	}, [handleQueryChange]);

	const handleSortChange = useCallback(
		(next: MembersSort): void => {
			void setSort(next.sort);
			void setOrder(next.order);
			void setPage(1);
		},
		[setSort, setOrder, setPage],
	);

	const handlePageChange = useCallback(
		(next: number): void => {
			void setPage(next);
		},
		[setPage],
	);

	const wrapControl = useCallback(
		(node: ReactElement): ReactElement => (
			<AuthZTooltip checks={[UserListPermission]}>{node}</AuthZTooltip>
		),
		[],
	);

	const refreshMembers = useCallback((): void => {
		void invalidateListUsersV3(queryClient);
	}, [queryClient]);

	const handleDrawerClose = useCallback((): void => {
		setSelectedMember(null);
	}, []);

	return (
		<div className="members-settings-page">
			<div className="members-settings">
				<div className="members-settings__header">
					<h1 className="members-settings__title">Members</h1>
					<p className="members-settings__subtitle">
						Overview of people added to this workspace.
					</p>
				</div>

				<FilterZone
					query={search}
					grammar={MEMBERS_DSL_GRAMMAR}
					testIdPrefix="members"
					placeholder="DSL Filter — e.g. name CONTAINS 'ada' AND status = 'active'"
					source={source}
					disabled={controlsDisabled}
					wrapControl={wrapControl}
					onQueryChange={handleQueryChange}
					extraFilters={({ draft, applyDraft, setDraft }): JSX.Element => (
						<MembersStatusFilter
							draft={draft}
							disabled={controlsDisabled}
							onApplyDraft={applyDraft}
							setDraft={setDraft}
						/>
					)}
					rightSlot={
						<AuthZButton
							size="md"
							variant="solid"
							color="primary"
							checks={[UserCreatePermission]}
							onClick={(): void => void setIsInviteOpen(true)}
							prefix={<Plus size={12} />}
							testId="invite-member-btn"
						>
							Invite member
						</AuthZButton>
					}
				/>
			</div>

			<AuthZGuardContent checks={[UserListPermission]}>
				{isError && error ? (
					<ErrorInPlace
						error={toAPIError(
							error,
							'An unexpected error occurred while fetching members.',
						)}
					/>
				) : queryError ? (
					<InvalidQueryState
						errorMessage={queryError}
						isCloudUser={!!isCloudUser}
						testIdPrefix="members"
					/>
				) : (
					<MembersTable
						data={members}
						loading={isFetching}
						total={total}
						currentPage={page}
						pageSize={MEMBERS_PAGE_SIZE}
						isFiltered={search !== MEMBERS_DEFAULT_QUERY}
						onClearSearch={handleClearSearch}
						onPageChange={handlePageChange}
						sort={sort}
						order={order}
						onSortChange={handleSortChange}
						onRowClick={setSelectedMember}
					/>
				)}
			</AuthZGuardContent>

			<InviteMembersModal
				open={isInviteOpen}
				onClose={(): void => void setIsInviteOpen(null)}
				onComplete={refreshMembers}
			/>

			<EditMemberDrawer
				member={selectedMember}
				onClose={handleDrawerClose}
				onComplete={refreshMembers}
			/>
		</div>
	);
}

export default MembersSettings;
