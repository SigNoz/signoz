import cx from 'classnames';
import { Plug2 } from '@signozhq/icons';
import { CONNECTOR_LOGOS } from './constants';
import { hasConnectorLogo } from './utils';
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
	if (hasConnectorLogo(iconKey)) {
		const logo = CONNECTOR_LOGOS[iconKey];
		return (
			<img
				src={logo.src}
				alt={logo.alt}
				width={size}
				height={size}
				className={cx(styles.logoImage, className)}
				data-testid={testId ?? `connector-logo-${iconKey}`}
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
