import { memo, MouseEventHandler } from 'react';
import { Link, TextSelect } from '@signozhq/icons';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Button } from '@signozhq/ui/button';

import './LogLinesActionButtons.styles.scss';

export interface LogLinesActionButtonsProps {
	handleShowContext: MouseEventHandler<HTMLElement>;
	onLogCopy: MouseEventHandler<HTMLElement>;
	customClassName?: string;
}

function LogLinesActionButtons({
	handleShowContext,
	onLogCopy,
	customClassName = '',
}: LogLinesActionButtonsProps): JSX.Element {
	return (
		<div className={`log-line-action-buttons ${customClassName}`}>
			<Tooltip title="Show in Context">
				<Button
					variant="ghost"
					color="secondary"
					size="sm"
					icon
					aria-label="Show in Context"
					onClick={handleShowContext}
					testId="log-line-show-context"
				>
					<TextSelect size={14} />
				</Button>
			</Tooltip>
			<span className="copy-log-btn">
				<Tooltip title="Copy Link">
					<Button
						variant="ghost"
						color="secondary"
						size="sm"
						icon
						aria-label="Copy Link"
						onClick={onLogCopy}
						testId="log-line-copy-link"
					>
						<Link size={14} />
					</Button>
				</Tooltip>
			</span>
		</div>
	);
}

LogLinesActionButtons.defaultProps = {
	customClassName: '',
};

export default memo(LogLinesActionButtons);
