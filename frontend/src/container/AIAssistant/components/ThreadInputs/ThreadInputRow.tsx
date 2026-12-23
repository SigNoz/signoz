import { useState } from 'react';
import { Check, Pencil, X } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Input } from '@signozhq/ui/input';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Typography } from '@signozhq/ui/typography';
import type { ThreadInput } from 'api/ai-assistant/threadInputs.types';

import { MAX_MESSAGE_LENGTH } from '../../constants';
import type { UseThreadInputsReturn } from '../../types';
import { parseMentions } from '../../utils/parseMentions';
import AddedContexts from '../MessageBubble/AddedContexts';

import styles from './ThreadInputs.module.scss';

interface ThreadInputRowProps {
	input: ThreadInput;
	inputs: UseThreadInputsReturn;
	canSend: boolean;
	statusLabel: string;
}

export default function ThreadInputRow({
	input,
	inputs: { isSaving, edit, remove, send },
	canSend,
	statusLabel,
}: ThreadInputRowProps): JSX.Element {
	// Keep the revision the user began editing so a refresh cannot mask a conflict.
	const [draft, setDraft] = useState<{
		input: ThreadInput | null;
		text: string;
	} | null>(null);
	const save = async (): Promise<void> => {
		if (!draft || isSaving || !draft.text.trim()) {
			return;
		}
		if (await edit(draft.input ?? input, draft.text.trim())) {
			setDraft(null);
		} else {
			setDraft((current) => current && { ...current, input: null });
		}
	};

	const { inputId, mode, status, content } = input;
	const mentions = parseMentions(input.mentions);
	const unsent =
		status === 'held' || status === 'failed' || status === 'ignored';
	const editable = status === 'queued' || unsent;
	if (!editable && draft) {
		setDraft(null);
	}
	const steering =
		mode === 'steer' && (status === 'sending' || status === 'queued');
	const label = steering ? 'Steering…' : statusLabel;
	return (
		<li className={styles.row}>
			<output className={styles.status}>
				<Typography
					as="span"
					variant="label"
					size="small"
					weight="medium"
					color="secondary"
					textOverflow="visible"
				>
					{label}
				</Typography>
			</output>
			{editable && draft ? (
				<>
					<div className={styles.editor}>
						{!draft.input && (
							<Typography
								as="p"
								variant="label"
								size="small"
								weight="regular"
								color="secondary"
								textOverflow="wrap"
							>
								Latest saved message — {content}
							</Typography>
						)}
						<Input.TextArea
							testId={`ai-input-editor-${inputId}`}
							aria-label="Edit follow-up"
							enterKeyHint="done"
							autoFocus
							readOnly={isSaving}
							readOnlyTooltip="Saving…"
							value={draft.text}
							maxLength={MAX_MESSAGE_LENGTH}
							rows={2}
							onChange={(event): void =>
								setDraft({ ...draft, text: event.target.value })
							}
							onKeyDown={(event): void => {
								if (event.nativeEvent.isComposing) {
									return;
								}
								if (event.key === 'Escape' && !isSaving) {
									event.stopPropagation();
									setDraft(null);
								} else if (event.key === 'Enter' && !event.shiftKey) {
									event.preventDefault();
									void save();
								}
							}}
						/>
					</div>
					<Button
						color="secondary"
						variant="ghost"
						icon
						size="sm"
						aria-label="Save changes"
						testId={`ai-input-save-${inputId}`}
						disabled={isSaving || !draft.text.trim()}
						disabledTooltip={isSaving ? 'Saving…' : 'Type a message first'}
						onClick={save}
					>
						<Check size={14} />
					</Button>
					<Button
						color="secondary"
						variant="ghost"
						icon
						size="sm"
						aria-label="Cancel edit"
						testId={`ai-input-cancel-${inputId}`}
						disabled={isSaving}
						disabledTooltip="Saving…"
						onClick={(): void => setDraft(null)}
					>
						<X size={14} />
					</Button>
				</>
			) : (
				<>
					<div className={styles.content} title={content}>
						<Typography
							as="p"
							variant="label"
							size="base"
							weight="regular"
							color="primary"
							textOverflow="ellipsis"
						>
							{content}
						</Typography>
					</div>
					{unsent && canSend && (
						<Button
							color="secondary"
							variant="outlined"
							size="sm"
							testId={`ai-input-send-${inputId}`}
							onClick={(): void => void send(input)}
						>
							Send now
						</Button>
					)}
					{editable && (
						<Tooltip title="Edit">
							<Button
								color="secondary"
								variant="ghost"
								icon
								size="sm"
								aria-label="Edit"
								testId={`ai-input-edit-${inputId}`}
								disabled={isSaving}
								disabledTooltip="Saving…"
								onClick={(): void => setDraft({ input, text: content })}
							>
								<Pencil size={14} />
							</Button>
						</Tooltip>
					)}
					{editable && (
						<Tooltip title="Remove">
							<Button
								color="secondary"
								variant="ghost"
								icon
								size="sm"
								aria-label="Remove"
								testId={`ai-input-remove-${inputId}`}
								disabled={isSaving}
								disabledTooltip="Saving…"
								onClick={(): void => void remove(input)}
							>
								<X size={14} />
							</Button>
						</Tooltip>
					)}
				</>
			)}
			{mentions && <AddedContexts mentions={mentions} placement="pending" />}
		</li>
	);
}
