import { Skeleton } from '@signozhq/ui/skeleton';

import styles from './LoadingContainer.module.scss';

function LoadingContainer(): JSX.Element {
	return (
		<div className={styles.loadingState} data-testid="loader">
			<Skeleton.Input size="lg" width="100%" active />
			<Skeleton.Input size="lg" width="100%" active />
			<Skeleton.Input size="lg" width="100%" active />
		</div>
	);
}

export default LoadingContainer;
