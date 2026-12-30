import { TriangleAlert } from '@signozhq/icons';

import { MAX_MESSAGE_LENGTH } from '../../constants';

import styles from './ChatInput.module.scss';

const WARNING_THRESHOLD = 15000;

interface LengthWarningProps {
	length: number;
}

export default function LengthWarning({
	length,
}: LengthWarningProps): JSX.Element | null {
	if (length < WARNING_THRESHOLD) {
		return null;
	}
	return (
		<output className={styles.charWarning}>
			<TriangleAlert size={12} />
			<span>
				{length}/{MAX_MESSAGE_LENGTH} characters. Limit is {MAX_MESSAGE_LENGTH}.
			</span>
		</output>
	);
}
