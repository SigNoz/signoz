import cx from 'classnames';
import { Pencil, X } from '@signozhq/icons';
import {
	InputModeDTO,
	InputStatusDTO,
	type ThreadInputDTO,
} from '@signozhq/noz-client';
import { Button } from '@signozhq/ui/button';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Typography } from '@signozhq/ui/typography';

import { FINISH_EDIT_TOOLTIP } from '../../constants';
import type { UseFollowUpEditReturn, UseThreadInputsReturn } from '../../types';
import { parseMentions } from '../../utils/parseMentions';
import { isEditable, isUnsent } from '../../utils/threadInputs';
import AddedContexts from '../MessageBubble/AddedContexts';

import { SAVING_TOOLTIP } from './constants';
import styles from './ThreadInputs.module.scss';

interface ThreadInputRowProps {
	input: ThreadInputDTO;
	inputs: UseThreadInputsReturn;
	edit: UseFollowUpEditReturn;
	canSend: boolean;
	statusLabel: string;
}

export default function ThreadInputRow({
	input,
	inputs: { isSaving, remove, send },
	edit: { editing, start: startEdit },
	canSend,
	statusLabel,
}: ThreadInputRowProps): JSX.Element {
	const { inputId, mode, status, content } = input;
	const mentions = parseMentions(input.mentions);
	const unsent = isUnsent(input);
	const editable = isEditable(input);
	const isEditing = editing?.inputId === inputId;
	const steering =
		mode === InputModeDTO.steer &&
		(status === InputStatusDTO.sending || status === InputStatusDTO.queued);
	const progress = steering ? 'Steering…' : statusLabel;
	const label = isEditing ? 'Editing' : progress;
	// A bubble waiting above the composer already reads as queued.
	const hasLabel = isEditing || steering || status !== InputStatusDTO.queued;
	return (
		<li className={cx(styles.row, { [styles.editing]: isEditing })}>
			<output className={styles.status}>
				{hasLabel && (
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
				)}
			</output>
			<div className={styles.bubble} title={content}>
				<Typography
					as="p"
					variant="label"
					size="base"
					weight="regular"
					color="main"
					textOverflow="ellipsis"
				>
					{content}
				</Typography>
				{mentions && (
					<div className={styles.contexts}>
						<AddedContexts mentions={mentions} placement="pending" />
					</div>
				)}
			</div>
			<div className={styles.actions}>
				{isEditing && (
					<Button
						color="secondary"
						variant="ghost"
						size="sm"
						testId={`ai-input-cancel-${inputId}`}
						disabled={isSaving}
						disabledTooltip={SAVING_TOOLTIP}
						onClick={editing.cancel}
					>
						Cancel
					</Button>
				)}
				{unsent && canSend && !isEditing && (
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
				{editable && !isEditing && (
					<Tooltip title="Edit">
						<Button
							color="secondary"
							variant="ghost"
							icon
							size="sm"
							aria-label="Edit"
							testId={`ai-input-edit-${inputId}`}
							disabled={isSaving || Boolean(editing)}
							disabledTooltip={isSaving ? SAVING_TOOLTIP : FINISH_EDIT_TOOLTIP}
							onClick={(): void => startEdit(input)}
						>
							<Pencil size={14} />
						</Button>
					</Tooltip>
				)}
				{editable && !isEditing && (
					<Tooltip title="Remove">
						<Button
							color="secondary"
							variant="ghost"
							icon
							size="sm"
							aria-label="Remove"
							testId={`ai-input-remove-${inputId}`}
							disabled={isSaving}
							disabledTooltip={SAVING_TOOLTIP}
							onClick={(): void => void remove(input)}
						>
							<X size={14} />
						</Button>
					</Tooltip>
				)}
			</div>
		</li>
	);
}
