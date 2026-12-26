import { Skeleton } from '@signozhq/ui/skeleton';
import cx from 'classnames';

import styles from './MapperRow.module.scss';

function MapperRowSkeleton(): JSX.Element {
	return (
		<tr className={styles.mapperRow}>
			<td className={cx(styles.skeletonCell, styles.targetCell)}>
				<Skeleton.Input size="sm" active width="55%" />
				<Skeleton.Button size="sm" active width={72} />
			</td>
			<td className={styles.skeletonCell}>
				<div className={styles.sources}>
					<Skeleton.Button size="sm" active width={88} />
					<Skeleton.Button size="sm" active width={56} />
				</div>
			</td>
			<td className={cx(styles.skeletonCell, styles.actionsCell)}>
				<div className={styles.rowActions}>
					<Skeleton.Button size="sm" active />
				</div>
			</td>
		</tr>
	);
}

export default MapperRowSkeleton;
