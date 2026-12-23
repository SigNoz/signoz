import React from 'react';
import { Button } from '@signozhq/ui/button';
import { DraftingCompass, ScrollText, Binoculars } from '@signozhq/icons';

import './GraphControlsPanel.styles.scss';

interface GraphControlsPanelProps {
	id: string;
	onViewLogsClick?: (e: React.MouseEvent) => void;
	onViewTracesClick: (e: React.MouseEvent) => void;
	onViewAPIMonitoringClick?: (e: React.MouseEvent) => void;
}

function GraphControlsPanel({
	id,
	onViewLogsClick,
	onViewTracesClick,
	onViewAPIMonitoringClick,
}: GraphControlsPanelProps): JSX.Element {
	return (
		<div id={id} className="graph-controls-panel">
			<div className="graph-controls-panel__actions">
				<Button
					variant="link"
					color="secondary"
					size="sm"
					prefix={<DraftingCompass size={14} />}
					onClick={onViewTracesClick}
				>
					View traces
				</Button>
				{onViewLogsClick && (
					<Button
						variant="link"
						color="secondary"
						size="sm"
						prefix={<ScrollText size={14} />}
						onClick={onViewLogsClick}
					>
						View logs
					</Button>
				)}
				{onViewAPIMonitoringClick && (
					<Button
						variant="link"
						color="secondary"
						size="sm"
						prefix={<Binoculars size={14} />}
						onClick={onViewAPIMonitoringClick}
					>
						View External APIs
					</Button>
				)}
			</div>
		</div>
	);
}

GraphControlsPanel.defaultProps = {
	onViewLogsClick: undefined,
	onViewAPIMonitoringClick: undefined,
};

export default GraphControlsPanel;
