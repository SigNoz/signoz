import { Spinner } from '@signozhq/ui/spinner';

import styles from './GuardLoading.module.scss';

function GuardLoading({ testId }: { testId: string }): JSX.Element {
	return (
		<div className={styles.guardLoading}>
			<Spinner size={20} aria-label="Checking permissions" testId={testId} />
		</div>
	);
}

export default GuardLoading;
