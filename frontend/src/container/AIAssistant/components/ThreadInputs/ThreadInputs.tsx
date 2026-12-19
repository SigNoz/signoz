import { Typography } from '@signozhq/ui/typography';

import type { useThreadInputs } from '../../hooks/useThreadInputs';

import ThreadInputRow from './ThreadInputRow';
import styles from './ThreadInputs.module.scss';

interface ThreadInputsProps {
	inputs: ReturnType<typeof useThreadInputs>;
	canSend: boolean;
}

export default function ThreadInputs({
	inputs,
	canSend,
}: ThreadInputsProps): JSX.Element | null {
	const { error } = inputs;
	const items = inputs.items.filter((item) => item.status !== 'accepted');
	if (!items.length && !error) {
		return null;
	}

	return (
		<>
			{items.length > 0 && (
				<ol
					className={styles.list}
					aria-label="Follow-ups and steering"
					data-testid="ai-thread-inputs"
				>
					{items.map((input) => (
						<ThreadInputRow
							key={input.inputId}
							input={input}
							inputs={inputs}
							canSend={canSend}
						/>
					))}
				</ol>
			)}
			{error && (
				<div className={styles.error} role="alert" data-testid="ai-input-error">
					<Typography
						as="p"
						variant="paragraph"
						size="small"
						weight="medium"
						color="danger"
						textOverflow="wrap"
					>
						{error}
					</Typography>
				</div>
			)}
		</>
	);
}
