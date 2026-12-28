import { Check } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Tooltip } from '@signozhq/ui/tooltip';

import { EMPTY_MESSAGE_TOOLTIP, SAVING_TOOLTIP } from '../../constants';
import type { FollowUpEdit } from '../../types';

interface SaveEditButtonProps {
	edit: FollowUpEdit | null;
}

export default function SaveEditButton({
	edit,
}: SaveEditButtonProps): JSX.Element | null {
	if (!edit) {
		return null;
	}
	const { text, isSaving, save } = edit;
	return (
		<Tooltip title="Save changes">
			<Button
				variant="solid"
				size="sm"
				icon
				color="primary"
				onClick={(): void => void save()}
				testId="ai-chat-input-save-edit"
				disabled={isSaving || !text.trim()}
				disabledTooltip={isSaving ? SAVING_TOOLTIP : EMPTY_MESSAGE_TOOLTIP}
				aria-label="Save changes"
			>
				<Check size={14} />
			</Button>
		</Tooltip>
	);
}
