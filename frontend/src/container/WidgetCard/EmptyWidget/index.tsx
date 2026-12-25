import { Typography } from '@signozhq/ui/typography';
import styles from './EmptyWidget.module.scss';

function EmptyWidget(): JSX.Element {
	return (
		<div className={styles.container}>
			<Typography
				variant="paragraph"
				size="base"
				weight="regular"
				color="inherit"
				as="span"
				textOverflow="wrap"
			>
				Click one of the widget types above (Time Series / Value) to add here
			</Typography>
		</div>
	);
}

export default EmptyWidget;
