import { memo, MouseEventHandler } from 'react';
import { Link, TextSelect } from '@signozhq/icons';
import { Button, Tooltip } from 'antd';

import './LogLinesActionButtons.styles.scss';

export interface LogLinesActionButtonsProps {
	handleShowContext?: MouseEventHandler<HTMLElement>;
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
			{handleShowContext && (
				<Tooltip title="Show in Context">
					<Button
						size="small"
						icon={<TextSelect size={14} />}
						className="show-context-btn"
						onClick={handleShowContext}
						data-testid="log-line-show-context"
					/>
				</Tooltip>
			)}
			<Tooltip title="Copy Link">
				<Button
					size="small"
					icon={<Link size={14} />}
					onClick={onLogCopy}
					className="copy-log-btn"
					data-testid="log-line-copy-link"
				/>
			</Tooltip>
		</div>
	);
}

LogLinesActionButtons.defaultProps = {
	handleShowContext: undefined,
	customClassName: '',
};

export default memo(LogLinesActionButtons);
