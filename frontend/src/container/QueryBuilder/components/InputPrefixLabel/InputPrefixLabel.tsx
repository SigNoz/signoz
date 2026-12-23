import styles from './InputPrefixLabel.module.scss';

interface InputPrefixLabelProps {
	text: string;
}

function InputPrefixLabel({ text }: InputPrefixLabelProps): JSX.Element {
	return <span className={styles.label}>{text}</span>;
}

export default InputPrefixLabel;
