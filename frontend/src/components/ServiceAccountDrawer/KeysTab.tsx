import { useCallback, useMemo, useState } from 'react';
import { KeyRound } from '@signozhq/icons';
import { Pagination } from '@signozhq/ui/pagination';
import { Skeleton } from '@signozhq/ui/skeleton';
import type { ServiceaccounttypesGettableFactorAPIKeyDTO } from 'api/generated/services/sigNoz.schemas';
import TanStackTable, { type SortState } from 'components/TanStackTableView';
import AuthZButton from 'lib/authz/components/AuthZButton/AuthZButton';
import { withAuthZContent } from 'lib/authz/components/withAuthZ/withAuthZContent';
import {
	APIKeyCreatePermission,
	APIKeyListPermission,
	buildSAAttachPermission,
} from 'lib/authz/hooks/useAuthZ/permissions/service-account.permissions';
import { parseAsBoolean, parseAsString, useQueryState } from 'nuqs';
import { useTimezone } from 'providers/Timezone';

import EditKeyModal from './EditKeyModal';
import { buildSAKeyColumns } from './keysTable.config';
import RevokeKeyModal from './RevokeKeyModal';
import {
	formatLastObservedAt,
	getSAKeyRowKey,
	getSAKeyRowTestId,
	sortSAKeys,
} from './utils';

import styles from './KeysTab.module.scss';

interface KeysTabProps {
	keys: ServiceaccounttypesGettableFactorAPIKeyDTO[];
	isLoading: boolean;
	isDisabled?: boolean;
	accountId?: string;
	currentPage: number;
	pageSize: number;
	onPageChange: (page: number) => void;
}

function KeysTab({
	keys,
	isLoading,
	isDisabled = false,
	accountId = '',
	currentPage,
	pageSize,
	onPageChange,
}: KeysTabProps): JSX.Element {
	const [, setIsAddKeyOpen] = useQueryState(
		'add-key',
		parseAsBoolean.withDefault(false),
	);
	const { formatTimezoneAdjustedTimestamp } = useTimezone();
	const [editKeyId, setEditKeyId] = useQueryState(
		'edit-key',
		parseAsString.withDefault(''),
	);
	const [, setRevokeKeyId] = useQueryState(
		'revoke-key',
		parseAsString.withDefault(''),
	);
	const editKey = keys.find((k) => k.id === editKeyId) ?? null;

	const [sort, setSort] = useState<SortState | null>(null);

	const handleformatLastObservedAt = useCallback(
		(lastObservedAt: string | null | undefined): string =>
			formatLastObservedAt(lastObservedAt, formatTimezoneAdjustedTimestamp),
		[formatTimezoneAdjustedTimestamp],
	);

	const onRevokeClick = useCallback(
		(keyId: string): void => {
			void setRevokeKeyId(keyId);
		},
		[setRevokeKeyId],
	);

	const columns = useMemo(
		() =>
			buildSAKeyColumns({
				isDisabled,
				accountId,
				onRevokeClick,
				formatObservedAt: handleformatLastObservedAt,
			}),
		[isDisabled, accountId, onRevokeClick, handleformatLastObservedAt],
	);

	const saKeysData = useMemo(
		() =>
			sortSAKeys(keys, sort).slice(
				(currentPage - 1) * pageSize,
				currentPage * pageSize,
			),
		[keys, sort, currentPage, pageSize],
	);

	const onRowClick = useCallback(
		(row: ServiceaccounttypesGettableFactorAPIKeyDTO): void => {
			if (!isDisabled) {
				void setEditKeyId(row.id);
			}
		},
		[isDisabled, setEditKeyId],
	);

	const getRowClassName = useCallback(
		(): string => (isDisabled ? styles.disabledRow : ''),
		[isDisabled],
	);

	if (isLoading) {
		return (
			<div className="keys-tab__loading" data-testid="keys-tab-loading">
				<Skeleton active paragraph={{ rows: 4 }} />
			</div>
		);
	}

	if (keys.length === 0) {
		return (
			<div className="keys-tab__empty">
				<KeyRound size={24} className="keys-tab__empty-icon" />
				<p className="keys-tab__empty-text">
					No keys. Start by creating one.{' '}
					<a
						href="https://signoz.io/docs/manage/administrator-guide/iam/service-accounts/#step-3-generate-an-api-key"
						target="_blank"
						rel="noopener noreferrer"
						className="keys-tab__learn-more"
					>
						Learn more
					</a>
				</p>
				<AuthZButton
					size="md"
					checks={[APIKeyCreatePermission, buildSAAttachPermission(accountId)]}
					authZEnabled={!isDisabled && !!accountId}
					variant="link"
					color="primary"
					onClick={async (): Promise<void> => {
						await setIsAddKeyOpen(true);
					}}
					disabled={isDisabled}
				>
					+ Add your first key
				</AuthZButton>
			</div>
		);
	}

	return (
		<>
			<TanStackTable<ServiceaccounttypesGettableFactorAPIKeyDTO>
				columns={columns}
				data={saKeysData}
				getRowKey={getSAKeyRowKey}
				getRowTestId={getSAKeyRowTestId}
				onRowClick={onRowClick}
				onSort={setSort}
				enableAlternatingRowColors
				disableVirtualScroll
				getRowClassName={getRowClassName}
				className={styles.table}
			/>

			{keys.length > pageSize && (
				<div className="sa-drawer__keys-pagination">
					<Pagination
						testId="keys-tab-pagination"
						current={currentPage}
						pageSize={pageSize}
						total={keys.length}
						onPageChange={onPageChange}
					/>
				</div>
			)}

			<EditKeyModal keyItem={editKey} />

			<RevokeKeyModal />
		</>
	);
}

export default withAuthZContent(KeysTab, {
	checks: [APIKeyListPermission],
	fallbackOnLoading: <Skeleton active paragraph={{ rows: 6 }} />,
});
