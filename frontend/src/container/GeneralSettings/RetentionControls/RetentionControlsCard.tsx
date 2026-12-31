import { ReactNode } from 'react';

import './RetentionControls.styles.scss';

function RetentionControlsCard({
	children,
}: RetentionControlsCardProps): JSX.Element {
	return (
		<div
			className="retention-controls-container"
			data-testid="retention-controls-card"
		>
			<div className="retention-controls-header">
				<span className="retention-controls-header-label">Retention Controls</span>
			</div>
			{children}
		</div>
	);
}

interface RetentionControlsCardProps {
	children: ReactNode;
}

export default RetentionControlsCard;
