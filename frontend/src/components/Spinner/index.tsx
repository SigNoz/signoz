import { CSSProperties } from 'react';
import { Loader } from '@signozhq/icons';
import { Spin, SpinProps } from 'antd';

import styles from './Spinner.module.scss';

const DEFAULT_STYLE = {};

function Spinner({
	size,
	tip,
	height,
	style = DEFAULT_STYLE,
	testId,
}: SpinnerProps): JSX.Element {
	return (
		<div
			className={styles.spinner}
			style={{ '--spinner-height': height ?? '100vh', ...style } as CSSProperties}
			data-testid={testId}
		>
			<Spin
				spinning
				size={size}
				tip={tip}
				indicator={
					<Loader
						className="animate-spin"
						role="img"
						aria-label="loading"
						size="md"
					/>
				}
			/>
		</div>
	);
}

interface SpinnerProps {
	size?: SpinProps['size'];
	tip?: SpinProps['tip'];
	height?: CSSProperties['height'];
	style?: CSSProperties;
	testId?: string;
}

export default Spinner;
