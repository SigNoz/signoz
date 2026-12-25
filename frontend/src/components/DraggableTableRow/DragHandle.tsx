import styles from './DraggableTableRow.module.scss';

// The whole row drags with a pointer, this is the keyboard's only tab stop
function DragHandle({ children }: { children: React.ReactNode }): JSX.Element {
	return (
		<button
			type="button"
			className={styles.handle}
			aria-label="Reorder"
			data-drag-handle
		>
			{children}
		</button>
	);
}

export default DragHandle;
