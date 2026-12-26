import Spinner from 'components/Spinner';

import styles from './DelayedSpinner.module.scss';

interface DelayedSpinnerProps {
	height?: string;
	testId?: string;
}

/** The page spinner, shown only when the wait is long enough to notice. */
function DelayedSpinner({ height, testId }: DelayedSpinnerProps): JSX.Element {
	return (
		<div className={styles.delayed}>
			<Spinner size="large" tip="Loading..." height={height} testId={testId} />
		</div>
	);
}

export default DelayedSpinner;
