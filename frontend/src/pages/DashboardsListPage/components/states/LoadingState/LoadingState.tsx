import styles from './LoadingState.module.scss';

const ROWS = [0, 1, 2, 3, 4];

function LoadingState(): JSX.Element {
	return (
		<div className={styles.wrapper} role="status" aria-label="Loading">
			{ROWS.map((row) => (
				<div key={row} className={styles.skeleton} />
			))}
		</div>
	);
}

export default LoadingState;
