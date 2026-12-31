import { useCallback } from 'react';
import { Link } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Tooltip } from '@signozhq/ui/tooltip';
import { useCopyLogLink } from 'hooks/logs/useCopyLogLink';

interface CopyLinkButtonProps {
	logId: string;
}

export function CopyLinkButton({ logId }: CopyLinkButtonProps): JSX.Element {
	const { onLogCopy } = useCopyLogLink(logId);

	const handleClick = useCallback((): void => onLogCopy(), [onLogCopy]);

	return (
		<Tooltip title="Copy link to log" side="top">
			<Button
				size="sm"
				variant="outlined"
				color="secondary"
				icon
				aria-label="Copy link to log"
				onClick={handleClick}
				testId="audit-log-detail-copy-link"
			>
				<Link size={14} />
			</Button>
		</Tooltip>
	);
}
