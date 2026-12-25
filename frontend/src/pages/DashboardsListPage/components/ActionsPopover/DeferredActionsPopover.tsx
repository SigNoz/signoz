import { EllipsisVertical } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { useDeferredMount } from 'hooks/useDeferredMount';

import ActionsPopover, { type ActionsPopoverProps } from './ActionsPopover';

/** The menu costs more to mount than the row it belongs to, so the rows paint first. */
function DeferredActionsPopover(props: ActionsPopoverProps): JSX.Element {
	const isReady = useDeferredMount();

	if (isReady) {
		return <ActionsPopover {...props} />;
	}
	return (
		<Button
			aria-label="Action"
			size="sm"
			icon
			variant="ghost"
			color="secondary"
			// The row navigates on click.
			onClick={(e): void => e.stopPropagation()}
		>
			<EllipsisVertical size={14} />
		</Button>
	);
}

export default DeferredActionsPopover;
