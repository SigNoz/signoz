import { useCallback } from 'react';

import type { Action } from '../types';
import ActionRow from './ActionRow';

interface ActionEntryProps {
	action: Action;
	/** Opens an entry with children or a breakout picker as a stack. */
	onOpen: (action: Action) => void;
}

/** One action: runs on click, or opens its stack. */
export default function ActionEntry({
	action,
	onOpen,
}: ActionEntryProps): JSX.Element {
	const opensStack = !!(action.children || action.breakout);
	const handleClick = useCallback((): void => {
		if (opensStack) {
			onOpen(action);
		} else {
			action.run?.();
		}
	}, [action, onOpen, opensStack]);

	return (
		<ActionRow
			label={action.label}
			icon={action.icon}
			opensStack={opensStack}
			loading={action.state === 'loading'}
			disabled={action.state === 'disabled'}
			disabledReason={action.disabledReason}
			onClick={handleClick}
			testId={action.testId}
		/>
	);
}
