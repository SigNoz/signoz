import { Skeleton } from '@signozhq/ui/skeleton';

import styles from './SpanDetailsSkeleton.module.scss';

function SpanDetailsSkeleton(): JSX.Element {
	return (
		<div className={styles.skeleton} data-testid="span-details-skeleton">
			<div className={styles.tabs}>
				<Skeleton.Button size="sm" width={96} />
				<Skeleton.Button size="sm" width={80} />
				<Skeleton.Button size="sm" width={72} />
			</div>
			<div className={styles.spanRow}>
				<Skeleton.Button size="sm" width={200} />
				<Skeleton.Button size="sm" width={80} />
			</div>
			<Skeleton title={false} paragraph={{ rows: 2, width: ['45%', '20%'] }} />
			<div className={styles.fields}>
				<Skeleton title={{ width: 64 }} paragraph={{ rows: 1, width: 80 }} />
				<Skeleton title={{ width: 88 }} paragraph={{ rows: 1, width: 48 }} />
				<Skeleton title={{ width: 64 }} paragraph={{ rows: 1, width: 160 }} />
			</div>
			<Skeleton.Button size="sm" width={96} />
			<Skeleton.Input size="sm" />
			<Skeleton
				title={false}
				paragraph={{
					rows: 8,
					width: ['30%', '45%', '35%', '50%', '25%', '40%', '55%', '30%'],
				}}
			/>
		</div>
	);
}

export default SpanDetailsSkeleton;
