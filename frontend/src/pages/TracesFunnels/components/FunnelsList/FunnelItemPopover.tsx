import { useState } from 'react';
import { Button } from '@signozhq/ui/button';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Popover, usePopoverHandle } from '@signozhq/ui/popover';
import cx from 'classnames';
import { Ellipsis, PencilLine, Trash2 } from '@signozhq/icons';
import { useAppContext } from 'providers/App/App';
import { FunnelData } from 'types/api/traceFunnels';

import DeleteFunnel from '../DeleteFunnel/DeleteFunnel';
import RenameFunnel from '../RenameFunnel/RenameFunnel';

interface FunnelItemPopoverProps {
	isPopoverOpen: boolean;
	setIsPopoverOpen: (isOpen: boolean) => void;
	funnel: FunnelData;
	shouldRedirectToTracesListOnDeleteSuccess?: boolean;
}

interface FunnelItemActionsProps {
	setIsPopoverOpen: (isOpen: boolean) => void;
	setIsRenameModalOpen: (isOpen: boolean) => void;
	setIsDeleteModalOpen: (isOpen: boolean) => void;
}

function FunnelItemActions({
	setIsPopoverOpen,
	setIsRenameModalOpen,
	setIsDeleteModalOpen,
}: FunnelItemActionsProps): JSX.Element {
	return (
		<div className="funnel-item__actions">
			<Button
				variant="ghost"
				color="secondary"
				size="md"
				width="100%"
				prefix={<PencilLine size={14} />}
				testId="funnel-action-rename"
				onClick={(): void => {
					setIsPopoverOpen(false);
					setIsRenameModalOpen(true);
				}}
			>
				Rename
			</Button>
			<Button
				variant="link"
				color="danger"
				size="md"
				width="100%"
				prefix={<Trash2 size={14} />}
				testId="funnel-action-delete"
				onClick={(): void => {
					setIsPopoverOpen(false);
					setIsDeleteModalOpen(true);
				}}
			>
				Delete
			</Button>
		</div>
	);
}

function FunnelItemPopover({
	isPopoverOpen,
	setIsPopoverOpen,
	funnel,
	shouldRedirectToTracesListOnDeleteSuccess,
}: FunnelItemPopoverProps): JSX.Element {
	const [isRenameModalOpen, setIsRenameModalOpen] = useState<boolean>(false);
	const [isDeleteModalOpen, setIsDeleteModalOpen] = useState<boolean>(false);
	const { hasEditPermission } = useAppContext();
	const popover = usePopoverHandle(setIsPopoverOpen);

	const handleRenameCancel = (): void => {
		setIsRenameModalOpen(false);
	};

	const preventDefault = (e: React.MouseEvent | React.KeyboardEvent): void => {
		e.preventDefault();
		e.stopPropagation();
	};

	if (!hasEditPermission) {
		return (
			<Tooltip title="You need editor or admin access to edit funnels">
				<Button
					variant="ghost"
					color="secondary"
					size="md"
					icon
					aria-label="You need editor or admin access to edit funnels"
					disabled
					disabledTooltip={undefined}
				>
					<Ellipsis size={14} />
				</Button>
			</Tooltip>
		);
	}

	return (
		<div
			onClick={preventDefault}
			role="button"
			tabIndex={0}
			className="funnel-item__actions-popover"
		>
			<Popover
				handle={popover}
				side="bottom"
				align="end"
				width={187}
				nativeButton
				trigger={
					<button
						type="button"
						className="funnel-item__action-trigger"
						data-testid="funnel-actions-trigger"
						aria-label="Funnel actions"
					>
						<Ellipsis
							className={cx('funnel-item__action-icon', {
								'funnel-item__action-icon--active': isPopoverOpen,
							})}
							size={14}
						/>
					</button>
				}
			>
				<FunnelItemActions
					setIsDeleteModalOpen={setIsDeleteModalOpen}
					setIsPopoverOpen={(): void => popover.close()}
					setIsRenameModalOpen={setIsRenameModalOpen}
				/>
			</Popover>

			<DeleteFunnel
				shouldRedirectToTracesListOnDeleteSuccess={
					shouldRedirectToTracesListOnDeleteSuccess
				}
				isOpen={isDeleteModalOpen}
				onClose={(): void => setIsDeleteModalOpen(false)}
				funnelId={funnel.funnel_id}
			/>

			<RenameFunnel
				isOpen={isRenameModalOpen}
				onClose={handleRenameCancel}
				funnelId={funnel.funnel_id}
				initialName={funnel.funnel_name}
			/>
		</div>
	);
}

FunnelItemPopover.defaultProps = {
	shouldRedirectToTracesListOnDeleteSuccess: true,
};
export default FunnelItemPopover;
