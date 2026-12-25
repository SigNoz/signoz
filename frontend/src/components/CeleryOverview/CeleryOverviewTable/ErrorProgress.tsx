import { Progress } from '@signozhq/ui/progress';

import styles from './CeleryOverviewTable.module.scss';

export default function ErrorProgress({
	value,
}: {
	value: string | number;
}): JSX.Element {
	const percent = Number(Number(value).toFixed(1));

	return (
		<div className={styles.progressContainer}>
			<div className={styles.progressBar}>
				<Progress
					percent={percent}
					showInfo
					color={
						percent >= 90 ? 'highlight-danger' : percent >= 60 ? 'warning' : 'success'
					}
				/>
			</div>
		</div>
	);
}
