import { Badge } from '@signozhq/ui/badge';
import { Typography } from '@signozhq/ui/typography';
import type { PreviewMessage } from 'api/notificationTemplates/types';

import { sanitizePreviewHtml } from './previewHtml';

import styles from './TemplatePreviewPanel.module.scss';

interface PreviewMessageCardProps {
	message: PreviewMessage;
}

/** One notification: its title and the body of each alert in it. */
function PreviewMessageCard({ message }: PreviewMessageCardProps): JSX.Element {
	return (
		<article className={styles.message} data-testid="template-preview-message">
			<div className={styles.messageHeader}>
				<Typography
					as="span"
					variant="paragraph"
					size="base"
					weight="medium"
					color="inherit"
					textOverflow="wrap"
					testId="template-preview-title"
				>
					{message.title}
				</Typography>
				{message.simulated && (
					<Badge textTransform="none" variant="outlined" color="warning">
						Simulated
					</Badge>
				)}
			</div>
			{message.bodies.length === 0 ? (
				<Typography
					as="p"
					variant="paragraph"
					size="small"
					weight="regular"
					color="secondary"
					textOverflow="wrap"
					testId="template-preview-title-only"
				>
					This channel shows only the title.
				</Typography>
			) : (
				message.bodies.map((body, index) => (
					// Bodies carry no identity of their own and never reorder.
					// eslint-disable-next-line react/no-array-index-key
					<div key={index} className={styles.bodyBlock}>
						<div
							className={styles.body}
							data-testid="template-preview-body"
							// eslint-disable-next-line react/no-danger
							dangerouslySetInnerHTML={{
								__html: sanitizePreviewHtml(body.content),
							}}
						/>
						{body.actions.length > 0 && (
							<div className={styles.actions}>
								{body.actions.map((action) => (
									<Typography.Link
										key={action.label}
										variant="paragraph"
										size="small"
										weight="medium"
										textOverflow="wrap"
										href={action.url}
										target="_blank"
									>
										{action.label}
									</Typography.Link>
								))}
							</div>
						)}
					</div>
				))
			)}
		</article>
	);
}

export default PreviewMessageCard;
