import styles from './ResetButton.module.scss';

interface ResetButtonProps {
	testId?: string;
	label?: string;
	onClick: () => void;
}

/** Link-styled button that puts a setting back. */
function ResetButton({
	testId = 'config-field-reset',
	label = 'Reset',
	onClick,
}: ResetButtonProps): JSX.Element {
	return (
		<button
			type="button"
			className={styles.reset}
			data-testid={testId}
			onClick={onClick}
		>
			{label}
		</button>
	);
}

export default ResetButton;
