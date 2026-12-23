import { MouseEvent, ReactNode } from 'react';
import { Collapse } from '@signozhq/ui/collapse';
import cx from 'classnames';

import styles from './AIThreadMessage.module.scss';

interface CollapsibleBlockProps {
	label: ReactNode;
	// Boxed: full-width bordered row.
	isBoxed?: boolean;
	testId?: string;
	children: ReactNode;
}

function CollapsibleBlock({
	label,
	isBoxed = false,
	testId,
	children,
}: CollapsibleBlockProps): JSX.Element {
	// Toggling must not count as a click on the message card; the body still does.
	const stopToggleFromSelectingCard = (event: MouseEvent): void => {
		if ((event.target as HTMLElement).closest('button[aria-expanded]')) {
			event.stopPropagation();
		}
	};

	return (
		// eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
		<div onClick={stopToggleFromSelectingCard}>
			<Collapse
				size="sm"
				variant={isBoxed ? 'outlined' : 'ghost'}
				defaultExpanded={false}
				title={<span data-testid={testId}>{label}</span>}
			>
				<div className={cx(styles.collapsible, isBoxed && styles.boxed)}>
					{children}
				</div>
			</Collapse>
		</div>
	);
}

CollapsibleBlock.defaultProps = {
	isBoxed: false,
	testId: undefined,
};

export default CollapsibleBlock;
