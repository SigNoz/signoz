import { useState } from 'react';
import { Button } from '@signozhq/ui/button';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Popover, usePopoverHandle } from '@signozhq/ui/popover';
import cx from 'classnames';
import { Ellipsis, PencilLine, Trash2 } from '@signozhq/icons';
import { useAppContext } from 'providers/App/App';
import { FunnelStepData } from 'types/api/traceFunnels';

import AddFunnelStepDetailsModal from './AddFunnelStepDetailsModal';
import DeleteFunnelStep from './DeleteFunnelStep';

export interface FunnelStepPopoverProps {
	isPopoverOpen: boolean;
	setIsPopoverOpen: (isOpen: boolean) => void;
	className?: string;
	stepData: {
		step_order: FunnelStepData['step_order'];
		name?: FunnelStepData['name'];
		description?: FunnelStepData['description'];
	};
	stepsCount: number;
	onStepRemove: () => void;
	isAddDetailsModalOpen: boolean;
	setIsAddDetailsModalOpen: (isOpen: boolean) => void;
}

interface FunnelStepActionsProps {
	setIsPopoverOpen: (isOpen: boolean) => void;
	setIsAddDetailsModalOpen: (isOpen: boolean) => void;
	setIsDeleteModalOpen: (isOpen: boolean) => void;
	stepsCount: number;
	hasEditPermission: boolean;
}

function FunnelStepActions({
	setIsPopoverOpen,
	setIsAddDetailsModalOpen,
	setIsDeleteModalOpen,
	stepsCount,
	hasEditPermission,
}: FunnelStepActionsProps): JSX.Element {
	return (
		<div className="funnel-item__actions">
			<Button
				variant="ghost"
				color="secondary"
				size="md"
				width="100%"
				prefix={<PencilLine size={14} />}
				disabled={!hasEditPermission}
				disabledTooltip={undefined}
				onClick={(): void => {
					setIsPopoverOpen(false);
					setIsAddDetailsModalOpen(true);
				}}
			>
				Add details
			</Button>

			<Tooltip
				title={
					!hasEditPermission
						? 'You need editor or admin access to delete steps'
						: stepsCount <= 2
							? 'Minimum 2 steps required'
							: 'Delete'
				}
			>
				<Button
					variant="link"
					color="danger"
					size="md"
					width="100%"
					prefix={<Trash2 size={14} />}
					testId="funnel-step-action-delete"
					disabled={stepsCount <= 2 || !hasEditPermission}
					disabledTooltip={undefined}
					onClick={(): void => {
						if (stepsCount > 2) {
							setIsPopoverOpen(false);
							setIsDeleteModalOpen(true);
						}
					}}
				>
					Delete
				</Button>
			</Tooltip>
		</div>
	);
}

function FunnelStepPopover({
	isPopoverOpen,
	setIsPopoverOpen,
	stepData,
	className,
	onStepRemove,
	stepsCount,
	isAddDetailsModalOpen,
	setIsAddDetailsModalOpen,
}: FunnelStepPopoverProps): JSX.Element {
	const [isDeleteModalOpen, setIsDeleteModalOpen] = useState<boolean>(false);
	const { hasEditPermission } = useAppContext();
	const popover = usePopoverHandle(setIsPopoverOpen);

	const preventDefault = (e: React.MouseEvent | React.KeyboardEvent): void => {
		e.preventDefault();
		e.stopPropagation();
	};

	if (!hasEditPermission) {
		return (
			<Tooltip title="You need editor or admin access to add details to step">
				<Button
					variant="ghost"
					color="secondary"
					size="md"
					icon
					aria-label="You need editor or admin access to add details to step"
					disabled
					disabledTooltip={undefined}
				>
					<Ellipsis size={14} />
				</Button>
			</Tooltip>
		);
	}

	return (
		<div onClick={preventDefault} role="button" tabIndex={0}>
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
						data-testid="funnel-step-actions"
						aria-label="Step actions"
					>
						<Ellipsis
							className={cx('funnel-item__action-icon', className, {
								'funnel-item__action-icon--active': isPopoverOpen,
							})}
							size={14}
						/>
					</button>
				}
			>
				<FunnelStepActions
					setIsDeleteModalOpen={setIsDeleteModalOpen}
					setIsPopoverOpen={(): void => popover.close()}
					setIsAddDetailsModalOpen={setIsAddDetailsModalOpen}
					stepsCount={stepsCount}
					hasEditPermission={hasEditPermission}
				/>
			</Popover>

			<DeleteFunnelStep
				isOpen={isDeleteModalOpen}
				onClose={(): void => setIsDeleteModalOpen(false)}
				onStepRemove={onStepRemove}
			/>

			<AddFunnelStepDetailsModal
				isOpen={isAddDetailsModalOpen}
				onClose={(): void => setIsAddDetailsModalOpen(false)}
				stepData={stepData}
			/>
		</div>
	);
}

FunnelStepPopover.defaultProps = {
	className: '',
};

export default FunnelStepPopover;
