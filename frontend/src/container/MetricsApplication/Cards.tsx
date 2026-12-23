import type { HTMLAttributes, MouseEventHandler } from 'react';
import { Button } from '@signozhq/ui/button';

import styles from './Cards.module.scss';

export function Card(
	props: Omit<HTMLAttributes<HTMLDivElement>, 'className'>,
): JSX.Element {
	return <div className={styles.graphCard} {...props} />;
}

export function PaddedCard(
	props: Omit<HTMLAttributes<HTMLDivElement>, 'className'>,
): JSX.Element {
	return <div className={styles.paddedCard} {...props} />;
}

interface ViewTracesButtonProps {
	/** The graph click handler shows and positions the element with this id. */
	id: string;
	onClick: MouseEventHandler<HTMLButtonElement>;
}

export function ViewTracesButton({
	id,
	onClick,
}: ViewTracesButtonProps): JSX.Element {
	return (
		<div id={id} className={styles.viewTraces}>
			<Button variant="outlined" color="secondary" size="sm" onClick={onClick}>
				View Traces
			</Button>
		</div>
	);
}
