import { useState } from 'react';
import { Check, Pencil, X } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Input } from '@signozhq/ui/input';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Typography } from '@signozhq/ui/typography';
import type { ThreadInput } from 'api/ai-assistant/threadInputs.types';

import type { useThreadInputs } from '../../hooks/useThreadInputs';

import styles from './ThreadInputs.module.scss';

interface ThreadInputRowProps {
	input: ThreadInput;
	inputs: ReturnType<typeof useThreadInputs>;
	canSend: boolean;
}

const statusLabels = {
	queued: 'Queued',
	sending: 'Sending…',
	ignored: 'Ignored',
	failed: 'Failed',
	held: 'On hold',
};

export default function ThreadInputRow({
	input,
	inputs: { isSaving, edit, remove, send },
	canSend,
}: ThreadInputRowProps): JSX.Element | null {
	// Keep the revision the user began editing so a refresh cannot mask a conflict.
	const [draft, setDraft] = useState<{
		input: ThreadInput;
		text: string;
	} | null>(null);
	const save = async (): Promise<void> => {
		if (!draft || isSaving || !draft.text.trim()) {
			return;
		}
		if (await edit(draft.input, draft.text.trim())) {
			setDraft(null);
		}
	};

	const { inputId, mode, status, content } = input;
	if (status === 'started' || status === 'canceled' || status === 'accepted') {
		return null;
	}
	const unsent =
		status === 'held' || status === 'failed' || status === 'ignored';
	const editable = status === 'queued' || unsent;
	const steering =
		mode === 'steer' && (status === 'sending' || status === 'queued');
	const label = steering ? 'Steering…' : statusLabels[status];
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
						<Input.TextArea
							testId={`ai-input-editor-${inputId}`}
							aria-label="Edit follow-up"
							enterKeyHint="done"
							autoFocus
							readOnly={isSaving}
							readOnlyTooltip="Saving…"
							value={draft.text}
							maxLength={20000}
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
		</li>
	);
}
