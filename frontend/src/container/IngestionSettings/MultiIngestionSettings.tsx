import { useCallback, useState } from 'react';
import { useCopyToClipboard } from 'react-use';
import { ArrowUpRight, Plus, Search } from '@signozhq/icons';
import { Input } from '@signozhq/ui/input';
import { Typography } from '@signozhq/ui/typography';
import type {
	GatewaytypesIngestionKeyDTO,
	GatewaytypesLimitDTO,
} from 'api/generated/services/sigNoz.schemas';
import { useNotifications } from 'hooks/useNotifications';
import AuthZButton from 'lib/authz/components/AuthZButton/AuthZButton';
import { AuthZGuardContent } from 'lib/authz/components/AuthZGuard/AuthZGuardContent';
import AuthZTooltip from 'lib/authz/components/AuthZTooltip/AuthZTooltip';
import {
	IngestionKeyCreatePermission,
	IngestionKeyListPermission,
} from 'lib/authz/hooks/useAuthZ/permissions/ingestion.permissions';
import { useAuthZ } from 'lib/authz/hooks/useAuthZ/useAuthZ';

import CreateKeyDialog from './components/CreateKeyDialog';
import DeleteKeyDialog from './components/DeleteKeyDialog';
import DeleteLimitDialog from './components/DeleteLimitDialog';
import EditKeyDialog from './components/EditKeyDialog';
import IngestionUrl from './components/IngestionUrl';
import KeyList from './components/KeyList';
import { useIngestionKeys } from './hooks/useIngestionKeys';
import { useLimitEditor } from './hooks/useLimitEditor';

import './IngestionSettings.styles.scss';

interface DialogState {
	open: 'create' | 'edit' | 'delete' | 'delete-limit' | null;
	/** Kept after the dialog closes, so its text holds through the exit animation. */
	apiKey?: GatewaytypesIngestionKeyDTO;
	limit?: GatewaytypesLimitDTO;
}

function MultiIngestionSettings(): JSX.Element {
	const { notifications } = useNotifications();
	const [, copyToClipboard] = useCopyToClipboard();
	const [dialog, setDialog] = useState<DialogState>({ open: null });

	const { permissions } = useAuthZ([IngestionKeyListPermission]);
	const canList = permissions?.[IngestionKeyListPermission].isGranted ?? false;

	const ingestionKeys = useIngestionKeys(canList);
	const { refetch, searchValue, onSearch, clearSearch } = ingestionKeys;
	const limitEditor = useLimitEditor(refetch);

	const handleCopy = useCallback(
		(text: string): void => {
			copyToClipboard(text);
			notifications.success({ message: 'Copied to clipboard' });
		},
		[copyToClipboard, notifications],
	);

	const handleClose = useCallback(
		(): void => setDialog((prev) => ({ ...prev, open: null })),
		[],
	);
	const handleCreate = useCallback(
		(): void => setDialog({ open: 'create' }),
		[],
	);
	const handleEdit = useCallback(
		(apiKey: GatewaytypesIngestionKeyDTO): void =>
			setDialog({ open: 'edit', apiKey }),
		[],
	);
	const handleDelete = useCallback(
		(apiKey: GatewaytypesIngestionKeyDTO): void =>
			setDialog({ open: 'delete', apiKey }),
		[],
	);
	const handleDeleteLimit = useCallback(
		(apiKey: GatewaytypesIngestionKeyDTO, limit: GatewaytypesLimitDTO): void =>
			setDialog({ open: 'delete-limit', apiKey, limit }),
		[],
	);

	return (
		<div className="ingestion-key-container">
			<div className="ingestion-key-content">
				<header>
					<Typography
						variant="label"
						size="large"
						weight="bold"
						color="main"
						as="h4"
						display="flex"
						gap={4}
						width="72%"
						marginY={4}
						textOverflow="wrap"
					>
						Ingestion Keys
					</Typography>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="secondary"
						as="span"
						textOverflow="wrap"
					>
						Create and manage ingestion keys for the SigNoz Cloud{' '}
						<a
							href="https://signoz.io/docs/ingestion/signoz-cloud/keys/"
							target="_blank"
							className="learn-more"
							rel="noreferrer"
							data-testid="ingestion-keys-learn-more"
						>
							Learn more <ArrowUpRight size={14} />
						</a>
					</Typography>
				</header>

				<IngestionUrl onCopy={handleCopy} />

				<div className="ingestion-keys-search-add-new">
					<AuthZTooltip
						triggerClassName="ingestion-keys-search-auth-trigger"
						checks={[IngestionKeyListPermission]}
					>
						<Input
							placeholder="Search for ingestion key..."
							prefix={<Search size={12} />}
							value={searchValue}
							onChange={onSearch}
						/>
					</AuthZTooltip>

					<div className="ingestion-keys-add-new">
						<AuthZButton
							size="md"
							color="primary"
							variant="solid"
							prefix={<Plus size={14} />}
							onClick={handleCreate}
							testId="ingestion-key-add-btn"
							checks={[IngestionKeyCreatePermission]}
						>
							New Ingestion key
						</AuthZButton>
					</div>
				</div>

				<AuthZGuardContent checks={[IngestionKeyListPermission]}>
					<KeyList
						ingestionKeys={ingestionKeys}
						limitEditor={limitEditor}
						onCopy={handleCopy}
						onEdit={handleEdit}
						onDelete={handleDelete}
						onDeleteLimit={handleDeleteLimit}
					/>
				</AuthZGuardContent>
			</div>

			<CreateKeyDialog
				open={dialog.open === 'create'}
				onClose={handleClose}
				refetchKeys={refetch}
			/>
			<EditKeyDialog
				open={dialog.open === 'edit'}
				apiKey={dialog.apiKey}
				onClose={handleClose}
				refetchKeys={refetch}
			/>
			<DeleteKeyDialog
				open={dialog.open === 'delete'}
				apiKey={dialog.apiKey}
				onClose={handleClose}
				refetchKeys={refetch}
				clearSearch={clearSearch}
			/>
			<DeleteLimitDialog
				open={dialog.open === 'delete-limit'}
				apiKey={dialog.apiKey}
				limit={dialog.limit}
				onClose={handleClose}
				refetchKeys={refetch}
			/>
		</div>
	);
}

export default MultiIngestionSettings;
