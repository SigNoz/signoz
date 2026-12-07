import cx from 'classnames';
import { Plug2 } from '@signozhq/icons';
import datadogLogoUrl from '@/assets/Logos/datadog.svg';

import styles from './ConnectorLogo.module.scss';

export interface ConnectorLogoProps {
	iconKey?: string | null;
	size?: number;
	className?: string;
	testId?: string;
}

export default function ConnectorLogo({
	iconKey,
	size = 16,
	className,
	testId,
}: ConnectorLogoProps): JSX.Element {
	if (iconKey === 'datadog') {
		return (
			<img
				src={datadogLogoUrl}
				alt="Datadog"
				width={size}
				height={size}
				className={cx(styles.logoImage, className)}
				data-testid={testId ?? 'connector-logo-datadog'}
			/>
		);
	}

	return (
		<Plug2
			size={size}
			className={cx(styles.fallbackIcon, className)}
			data-testid={testId ?? 'connector-logo-generic'}
		/>
	);
}
