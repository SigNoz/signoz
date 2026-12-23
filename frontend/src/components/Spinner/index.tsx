import { CSSProperties, ReactNode } from 'react';
import { Loader } from '@signozhq/icons';

import { SpinerStyle } from './styles';

function Spinner({ height, style, testId }: SpinnerProps): JSX.Element {
	return (
		<SpinerStyle
			height={height}
			style={style}
			data-testid={testId}
			aria-live="polite"
			aria-busy
		>
			<Loader className="animate-spin" role="img" aria-label="loading" size="md" />
		</SpinerStyle>
	);
}

interface SpinnerProps {
	size?: 'small' | 'default' | 'large' | number;
	tip?: ReactNode;
	height?: CSSProperties['height'];
	style?: CSSProperties;
	testId?: string;
}
Spinner.defaultProps = {
	size: undefined,
	tip: undefined,
	height: undefined,
	style: {},
	testId: undefined,
};

export default Spinner;
