import { Typography } from '@signozhq/ui/typography';

import type { PreviewMessage } from '../../types';
import { sanitizePreviewHtml } from './previewHtml';

import styles from './TemplatePreviewPanel.module.scss';

interface PreviewMessageCardProps {
	message: PreviewMessage;
}

/** One notification: its title and the body of each alert in it. */
function PreviewMessageCard({ message }: PreviewMessageCardProps): JSX.Element {
	return (
		<article className={styles.message} data-testid="template-preview-message">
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
					<div
						// Bodies carry no identity of their own and never reorder.
						// eslint-disable-next-line react/no-array-index-key
						key={index}
						className={styles.body}
						data-testid="template-preview-body"
						// eslint-disable-next-line react/no-danger
						dangerouslySetInnerHTML={{
							__html: sanitizePreviewHtml(body.content),
						}}
					/>
				))
			)}
		</article>
	);
}

export default PreviewMessageCard;
