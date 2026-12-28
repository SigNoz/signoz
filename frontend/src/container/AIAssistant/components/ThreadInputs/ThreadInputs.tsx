import { Badge } from '@signozhq/ui/badge';
import { Typography } from '@signozhq/ui/typography';
import cx from 'classnames';

import type { UseFollowUpEditReturn, UseThreadInputsReturn } from '../../types';
import { useVariant } from '../../VariantContext';

import { CLOSED_STACK_SIZE, STATUS_LABELS } from './constants';
import ThreadInputRow from './ThreadInputRow';
import styles from './ThreadInputs.module.scss';

interface ThreadInputsProps {
	inputs: UseThreadInputsReturn;
	edit: UseFollowUpEditReturn;
	canSend: boolean;
}

export default function ThreadInputs({
	inputs,
	edit,
	canSend,
}: ThreadInputsProps): JSX.Element | null {
	const { error } = inputs;
	const variant = useVariant();
	const containerClass = cx(styles.container, {
		[styles.compact]: variant === 'panel',
		[styles.fullPage]: variant === 'page',
	});
	const rows = inputs.items.flatMap((input) => {
		const statusLabel = STATUS_LABELS[input.status];
		if (!statusLabel) {
			return [];
		}
		return (
			<ThreadInputRow
				key={input.inputId}
				input={input}
				inputs={inputs}
				edit={edit}
				statusLabel={statusLabel}
				canSend={canSend}
			/>
		);
	});
	const hiddenCount = rows.length - CLOSED_STACK_SIZE;
	if (!rows.length && !error) {
		return null;
	}

	return (
		<div className={containerClass}>
			{rows.length > 0 && (
				<div className={styles.queue} data-testid="ai-thread-inputs">
					<div className={styles.stack}>
						<ol className={styles.list} aria-label="Follow-ups and steering">
							{rows}
						</ol>
						{hiddenCount > 0 && (
							<div className={styles.more}>
								<Badge
									variant="outlined"
									color="secondary"
									textTransform="none"
									testId="ai-inputs-more"
								>
									{`+${hiddenCount}`}
								</Badge>
							</div>
						)}
					</div>
				</div>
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
		</div>
	);
}
