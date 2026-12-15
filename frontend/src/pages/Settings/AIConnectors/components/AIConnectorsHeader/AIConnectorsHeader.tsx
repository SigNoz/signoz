import { Typography } from '@signozhq/ui/typography';

import styles from './AIConnectorsHeader.module.scss';

export default function AIConnectorsHeader(): JSX.Element {
	return (
		<header className={styles.header}>
			<Typography
				as="h1"
				variant="label"
				size="large"
				weight="medium"
				color="main"
				textOverflow="wrap"
			>
				AI Connectors
			</Typography>
			<Typography
				as="p"
				variant="paragraph"
				size="base"
				weight="regular"
				color="secondary"
				textOverflow="wrap"
			>
				Connect external MCP servers so Noz can query third-party observability
				tools alongside SigNoz. Credentials are encrypted per organisation, and
				write tools require human approval by default.
			</Typography>
		</header>
	);
}
