import { CSSProperties, ReactNode } from 'react';
import { Loader } from '@signozhq/icons';

import styles from './Spinner.module.scss';

const DEFAULT_STYLE = {};

function Spinner({
	height,
	style = DEFAULT_STYLE,
	testId,
}: SpinnerProps): JSX.Element {
	return (
		<div
			className={styles.spinner}
			style={{ '--spinner-height': height ?? '100vh', ...style } as CSSProperties}
			data-testid={testId}
			aria-live="polite"
			aria-busy
		>
			<Loader className="animate-spin" role="img" aria-label="loading" size="md" />
		</div>
	);
}

interface SpinnerProps {
	size?: 'small' | 'default' | 'large' | number;
	tip?: ReactNode;
	height?: CSSProperties['height'];
	style?: CSSProperties;
	testId?: string;
}

export default Spinner;
