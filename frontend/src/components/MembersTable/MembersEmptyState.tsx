import styles from './MembersTable.module.scss';

function MembersEmptyState(): JSX.Element {
	return (
		<div className={styles.emptyState}>
			<span className={styles.emptyEmoji} role="img" aria-label="monocle face">
				🧐
			</span>
			<p className={styles.emptyText}>No members found</p>
		</div>
	);
}

export default MembersEmptyState;
