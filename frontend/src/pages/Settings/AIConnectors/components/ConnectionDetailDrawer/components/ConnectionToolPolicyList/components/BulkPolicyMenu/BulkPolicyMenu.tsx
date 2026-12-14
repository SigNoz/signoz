import { useState } from 'react';
import { ChevronDown } from '@signozhq/icons';
import { AlertDialog } from '@signozhq/ui/alert-dialog';
import { Button } from '@signozhq/ui/button';
import { Dropdown, type DropdownItemType } from '@signozhq/ui/dropdown';
import type { BulkToolPolicyActionDTO } from '@signozhq/noz-client';

import { BULK_POLICY_ACTIONS } from 'pages/Settings/AIConnectors/constants';
import { useConnectionUpdateLock } from 'pages/Settings/AIConnectors/hooks/useConnectionUpdateLock';

interface BulkPolicyMenuProps {
	connectionId: string;
	isUpdating: boolean;
	onBulkAction: (action: BulkToolPolicyActionDTO) => void;
}

export default function BulkPolicyMenu({
	connectionId,
	isUpdating,
	onBulkAction,
}: BulkPolicyMenuProps): JSX.Element {
	const updateLock = useConnectionUpdateLock(connectionId);
	const [pending, setPending] = useState<
		(typeof BULK_POLICY_ACTIONS)[number] | null
	>(null);

	const toItem = (
		entry: (typeof BULK_POLICY_ACTIONS)[number],
	): DropdownItemType => ({
		type: 'item',
		value: entry.action,
		label: entry.label,
		danger: Boolean(entry.confirm),
		testId: `bulk-policy-${entry.action}`,
		onClick: (): void => {
			if (entry.confirm) {
				setPending(entry);
			} else {
				onBulkAction(entry.action);
			}
		},
	});

	const items: DropdownItemType[] = [
		...BULK_POLICY_ACTIONS.filter((entry) => !entry.confirm).map(toItem),
		{ type: 'separator', value: 'bulk-policy-separator' },
		...BULK_POLICY_ACTIONS.filter((entry) => entry.confirm).map(toItem),
	];

	return (
		<>
			<Dropdown
				items={items}
				nativeButton
				side="bottom"
				align="end"
				disabled={updateLock.disabled || isUpdating}
				disabledTooltip={
					updateLock.disabled ? updateLock.disabledTooltip : 'Updating tool policies'
				}
				testId="bulk-policy-menu"
			>
				<Button
					size="md"
					variant="outlined"
					color="secondary"
					suffix={<ChevronDown size={13} />}
				>
					Bulk actions
				</Button>
			</Dropdown>

			<AlertDialog
				open={pending !== null}
				title={pending?.confirm?.title ?? ''}
				color="danger"
				confirmText={pending?.confirm?.confirmText ?? 'Confirm'}
				cancelText="Cancel"
				testId="bulk-policy-confirm-dialog"
				onCancel={(): void => setPending(null)}
				onConfirm={(): void => {
					if (pending) {
						onBulkAction(pending.action);
					}
					setPending(null);
				}}
			>
				{pending?.confirm?.body}
			</AlertDialog>
		</>
	);
}
