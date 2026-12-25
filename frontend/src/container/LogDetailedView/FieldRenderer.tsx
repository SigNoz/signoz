import { Badge } from '@signozhq/ui/badge';
import { Divider } from '@signozhq/ui/divider';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Typography } from '@signozhq/ui/typography';

import styles from './FieldRenderer.module.scss';
import { FieldRendererProps } from './LogDetailedView.types';
import { getFieldAttributes } from './utils';

import './FieldRenderer.styles.scss';

function FieldRenderer({ field }: FieldRendererProps): JSX.Element {
	const { dataType, newField, logType } = getFieldAttributes(field);

	return (
		<span className="field-renderer-container">
			{dataType && newField && logType ? (
				<>
					<Tooltip title={newField} side="left">
						<Typography
							variant="code"
							size="base"
							weight="regular"
							color="primary"
							as="p"
							textOverflow="ellipsis"
						>
							{newField}{' '}
						</Typography>
					</Tooltip>

					<div className="tags">
						<Badge color="secondary" variant="outlined">
							<span className={styles.tagLabel}>
								type
								<Divider orientation="vertical" />{' '}
							</span>
							<span className={styles.tagValue}>{logType}</span>
						</Badge>
						<Badge color="secondary" variant="outlined">
							<span className={styles.tagLabel}>
								data type <Divider orientation="vertical" />{' '}
							</span>
							<span className={styles.tagValue}>{dataType}</span>
						</Badge>
					</div>
				</>
			) : (
				<span className="label">{field}</span>
			)}
		</span>
	);
}

export default FieldRenderer;
