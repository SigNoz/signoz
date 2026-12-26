import { Tooltip } from '@signozhq/ui/tooltip';

import './OptionRenderer.styles.scss';
import { Badge } from '@signozhq/ui/badge';

import styles from './OptionRenderer.module.scss';

function OptionRenderer({
	label,
	value,
	dataType,
	type,
}: OptionRendererProps): JSX.Element {
	return (
		<span className="option">
			{type ? (
				<Tooltip title={`${value}`} side="top" align="start">
					<div className="selectOptionContainer">
						<div className="option-value">{value}</div>
						<div className="option-meta-data-container">
							<Badge color="secondary" variant="outlined">
								<span className={styles.tagLabel}>Type: </span>
								<span className={styles.tagValue}>{type}</span>
							</Badge>
							<Badge color="secondary" variant="outlined">
								<span className={styles.tagLabel}>Data type: </span>
								<span className={styles.tagValue}>{dataType}</span>
							</Badge>
						</div>
					</div>
				</Tooltip>
			) : (
				<Tooltip title={label} side="top" align="start">
					<span>{label}</span>
				</Tooltip>
			)}
		</span>
	);
}

interface OptionRendererProps {
	label: string;
	value: string;
	dataType: string | undefined;
	type: string;
}

export default OptionRenderer;
