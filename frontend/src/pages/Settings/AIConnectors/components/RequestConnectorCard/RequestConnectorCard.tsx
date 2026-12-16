import { useState } from 'react';
import { Cable, MessageSquarePlus } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Typography } from '@signozhq/ui/typography';

import RequestConnectorDialog from './components/RequestConnectorDialog/RequestConnectorDialog';
import styles from './RequestConnectorCard.module.scss';

export default function RequestConnectorCard(): JSX.Element {
	const [isDialogOpen, setIsDialogOpen] = useState(false);

	return (
		<article className={styles.card} data-testid="request-connector-card">
			<div className={styles.identity}>
				<div className={styles.iconFrame}>
					<Cable size={22} />
				</div>
				<Typography
					as="h3"
					variant="label"
					size="medium"
					weight="medium"
					color="main"
					textOverflow="wrap"
				>
					Request a connector
				</Typography>
			</div>

			<Typography
				as="p"
				variant="paragraph"
				size="base"
				weight="regular"
				color="secondary"
				textOverflow="wrap"
			>
				Not seeing the tool you need? Tell us which MCP server Noz should support
				next.
			</Typography>

			<div className={styles.footer}>
				<Button
					size="sm"
					variant="outlined"
					color="secondary"
					prefix={<MessageSquarePlus size={14} />}
					testId="request-connector-button"
					onClick={(): void => setIsDialogOpen(true)}
				>
					Request a connector
				</Button>
			</div>

			<RequestConnectorDialog
				open={isDialogOpen}
				onClose={(): void => setIsDialogOpen(false)}
			/>
		</article>
	);
}
