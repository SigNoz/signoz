import { SolidInfoCircle } from '@signozhq/icons';
import { Typography } from '@signozhq/ui/typography';

import { DisplayThresholdProps } from 'container/WidgetCard/Header/types';
import styles from './DisplayThreshold.module.scss';

function DisplayThreshold({ threshold }: DisplayThresholdProps): JSX.Element {
	return (
		<div className={styles.container}>
			<Typography
				variant="paragraph"
				size="base"
				weight="regular"
				color="tertiary"
				as="span"
				textOverflow="wrap"
			>
				Threshold{' '}
			</Typography>
			<Typography
				variant="paragraph"
				size="base"
				weight="regular"
				color="tertiary"
				as="span"
				display="inline-flex"
				marginLeft={2}
				textOverflow="wrap"
			>
				{threshold || <SolidInfoCircle size="md" />}
			</Typography>
		</div>
	);
}

export default DisplayThreshold;
