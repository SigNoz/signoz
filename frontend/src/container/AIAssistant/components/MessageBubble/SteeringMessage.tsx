import type { SteeringBlock } from '../../types';

import styles from './MessageBubble.module.scss';

export default function SteeringMessage({
	inputId,
	content,
}: Pick<SteeringBlock, 'inputId' | 'content'>): JSX.Element {
	return (
		<div
			className={styles.steering}
			data-testid={`ai-steering-${inputId}`}
			role="note"
			aria-label="Your message, received by Noz"
		>
			<p className={styles.text}>{content}</p>
		</div>
	);
}
