import { ReactNode } from 'react';
import { Popover, PopoverSideType } from '@signozhq/ui/popover';

interface ErrorPopoverProps {
	/** Content to display in the popover */
	content: ReactNode;
	/** Element that triggers the popover */
	children: ReactNode;
	placement?: PopoverSideType;
}

/**
 * ErrorPopover - A simple interface for displaying content in a hover popover.
 *
 * @example
 * <ErrorPopover content={<ErrorContent error={error} />}>
 *   <CircleX />
 * </ErrorPopover>
 */
function ErrorPopover({
	content,
	children,
	placement = 'top',
}: ErrorPopoverProps): JSX.Element {
	return (
		<Popover
			trigger={<span>{children}</span>}
			nativeButton={false}
			openOnHover
			side={placement}
			align="center"
			maxWidth={600}
		>
			{content}
		</Popover>
	);
}

export default ErrorPopover;
