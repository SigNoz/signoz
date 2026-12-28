import { useState } from 'react';
import cx from 'classnames';
import { Button } from '@signozhq/ui/button';
import logEvent from 'api/common/logEvent';
import { Checkbox } from '@signozhq/ui/checkbox';
import { RadioGroup } from '@signozhq/ui/radio-group';

import { AIAssistantEvents } from '../../../events';
import { useAIAssistantAnalyticsContext } from '../../../hooks/useAIAssistantAnalyticsContext';
import { useSendFollowUp } from '../../../hooks/useSendFollowUp';
import { useAIAssistantStore } from '../../../store/useAIAssistantStore';
import { useMessageContext } from '../../MessageContext';

import blockStyles from '../Block.module.scss';
import styles from './InteractiveQuestion.module.scss';

interface Option {
	value: string;
	label: string;
}

export interface QuestionData {
	question?: string;
	type?: 'radio' | 'checkbox';
	options: (string | Option)[];
}

function normalizeOption(opt: string | Option): Option {
	return typeof opt === 'string' ? { value: opt, label: opt } : opt;
}

export default function InteractiveQuestion({
	data,
}: {
	data: QuestionData;
}): JSX.Element {
	const { question, type = 'radio', options } = data;
	const normalized = options.map(normalizeOption);

	const { messageId } = useMessageContext();
	const answeredBlocks = useAIAssistantStore((s) => s.answeredBlocks);
	const markBlockAnswered = useAIAssistantStore((s) => s.markBlockAnswered);
	const { sendFollowUp, disabledReason } = useSendFollowUp();
	const { threadId, page, mode } = useAIAssistantAnalyticsContext();

	// Persist selected state locally only for the pending (not-yet-submitted) case
	const [selected, setSelected] = useState<string[]>([]);

	// Durable answered state from the store — survives re-renders/remounts
	const answeredText = messageId ? answeredBlocks[messageId] : undefined;
	const isAnswered = answeredText !== undefined;

	const handleSubmit = async (values: string[]): Promise<void> => {
		if (values.length === 0) {
			return;
		}
		const answer = values.join(', ');
		void logEvent(AIAssistantEvents.MessageSent, {
			threadId,
			page,
			mode,
			queryLength: answer.length,
			hasContext: false,
			respondingToClarification: false,
		});
		const isSent = await sendFollowUp(answer);
		if (isSent && messageId) {
			markBlockAnswered(messageId, answer);
		}
		// A checked radio ignores clicks, so clear it to let the user retry.
		if (!isSent && type === 'radio') {
			setSelected([]);
		}
	};

	if (isAnswered) {
		return (
			<div className={cx(blockStyles.block, styles.answered)}>
				<span className={styles.check}>✓</span>
				<span className={styles.answerText}>{answeredText}</span>
			</div>
		);
	}

	return (
		<div className={blockStyles.block}>
			{question && <p className={blockStyles.title}>{question}</p>}

			{type === 'radio' ? (
				<RadioGroup
					color="primary"
					disabled={Boolean(disabledReason)}
					disabledTooltip={disabledReason}
					textOverflow="wrap"
					testId="ai-question-options"
					value={selected[0] ?? null}
					onChange={(value): void => {
						setSelected([value]);
						void handleSubmit([value]);
					}}
					items={normalized.map((opt) => ({
						value: opt.value,
						label: <span className={styles.option}>{opt.label}</span>,
					}))}
				/>
			) : (
				<>
					<div className={cx(styles.options, styles.checkbox)}>
						{normalized.map((opt) => (
							<Checkbox
								color="primary"
								key={opt.value}
								value={selected.includes(opt.value)}
								onChange={(checked): void => {
									setSelected((prev) =>
										checked === true
											? [...prev, opt.value]
											: prev.filter((v) => v !== opt.value),
									);
								}}
							>
								{opt.label}
							</Checkbox>
						))}
					</div>
					<Button
						disabledTooltip={disabledReason ?? 'Select at least one option'}
						color="primary"
						variant="solid"
						size="sm"
						disabled={Boolean(disabledReason) || selected.length === 0}
						onClick={(): void => void handleSubmit(selected)}
					>
						Confirm
					</Button>
				</>
			)}
		</div>
	);
}
