import { X } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Tooltip } from '@signozhq/ui/tooltip';
import type { ServiceaccounttypesGettableFactorAPIKeyDTO } from 'api/generated/services/sigNoz.schemas';
import type { TableColumnDef } from 'components/TanStackTableView';
import AuthZButton from 'lib/authz/components/AuthZButton/AuthZButton';
import {
	buildAPIKeyDeletePermission,
	buildSADetachPermission,
} from 'lib/authz/hooks/useAuthZ/permissions/service-account.permissions';
import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import dayjs from 'dayjs';

import styles from './KeysTab.module.scss';

type Key = ServiceaccounttypesGettableFactorAPIKeyDTO;

const STATIC_COLUMN = {
	enableMove: false,
	enableResize: false,
	enableRemove: false,
	canBeHidden: false,
} as const;

interface BuildSAKeyColumnsParams {
	isDisabled: boolean;
	accountId: string;
	onRevokeClick: (keyId: string) => void;
	formatObservedAt: (lastObservedAt: string | null | undefined) => string;
}

function renderExpiry(expiresAt: number): JSX.Element {
	if (expiresAt === 0) {
		return <span className={styles.expiryNever}>Never</span>;
	}
	const expiryDate = dayjs.unix(expiresAt);
	if (expiryDate.isBefore(dayjs())) {
		return <span className={styles.expiryExpired}>Expired</span>;
	}
	return <span>{expiryDate.format(DATE_TIME_FORMATS.MONTH_DATE)}</span>;
}

export function buildSAKeyColumns({
	isDisabled,
	accountId,
	onRevokeClick,
	formatObservedAt,
}: BuildSAKeyColumnsParams): TableColumnDef<Key>[] {
	return [
		{
			...STATIC_COLUMN,
			id: 'name',
			header: (): JSX.Element => <span className={styles.headerLabel}>Name</span>,
			accessorKey: 'name',
			enableSort: true,
			// A button, so the row opens from the keyboard: Enter and Space click it,
			// and the click reaches the row.
			cell: ({ row }): JSX.Element => (
				<Button
					variant="link"
					color="secondary"
					size="md"
					aria-label={`Edit key ${row.name || 'options'}`}
					disabled={isDisabled}
					disabledTooltip={isDisabled ? 'Service account disabled' : undefined}
					testId={`keys-tab-name-${row.id}`}
				>
					{row.name ?? '—'}
				</Button>
			),
		},
		{
			...STATIC_COLUMN,
			id: 'expiry',
			header: (): JSX.Element => (
				<span className={styles.headerLabel}>Expiry</span>
			),
			accessorKey: 'expiresAt',
			enableSort: true,
			width: { fixed: 160 },
			cell: ({ row }): JSX.Element => renderExpiry(row.expiresAt),
		},
		{
			...STATIC_COLUMN,
			id: 'lastObservedAt',
			header: (): JSX.Element => (
				<span className={styles.headerLabel}>Last Observed At</span>
			),
			accessorKey: 'lastObservedAt',
			enableSort: true,
			width: { fixed: 220 },
			cell: ({ row }): string => formatObservedAt(row.lastObservedAt),
		},
		{
			...STATIC_COLUMN,
			id: 'action',
			header: '',
			width: { fixed: 48, ignoreLastColumnFill: true },
			cell: ({ row }): JSX.Element => (
				<Tooltip title={isDisabled ? undefined : 'Revoke Key'} side="bottom">
					{/* A direct AuthZButton child stops opening on hover once its permission check settles. */}
					<span>
						<AuthZButton
							checks={[
								buildAPIKeyDeletePermission(row.id),
								buildSADetachPermission(accountId),
							]}
							authZEnabled={!isDisabled && !!accountId}
							variant="solid"
							size="sm"
							color="danger"
							icon
							aria-label="Revoke Key"
							disabled={isDisabled}
							disabledTooltip={isDisabled ? 'Service account disabled' : undefined}
							onClick={(e): void => {
								e.stopPropagation();
								onRevokeClick(row.id);
							}}
							testId="keys-tab-revoke-btn"
						>
							<X size={12} />
						</AuthZButton>
					</span>
				</Tooltip>
			),
		},
	];
}
