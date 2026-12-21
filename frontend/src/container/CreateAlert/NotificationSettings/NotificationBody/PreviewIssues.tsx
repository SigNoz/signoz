import { CircleAlert, TriangleAlert } from '@signozhq/icons';
import { Typography } from '@signozhq/ui/typography';
import type { PreviewIssue } from 'api/notificationTemplates/types';

import styles from './TemplatePreviewPanel.module.scss';

interface PreviewIssuesProps {
	errors: PreviewIssue[];
	warnings: PreviewIssue[];
}

const issueText = ({ variable, channel, message }: PreviewIssue): string =>
	[variable ?? channel, message].filter(Boolean).join(': ');

const issueKey = ({ code, field, variable, channel }: PreviewIssue): string =>
	[code, field, variable ?? '', channel ?? ''].join('|');

/** The template's errors, then the warnings for the channel on screen. */
function PreviewIssues({ errors, warnings }: PreviewIssuesProps): JSX.Element {
	return (
		<ul className={styles.issues} data-testid="template-preview-issues">
			{errors.map((issue) => (
				<li key={issueKey(issue)} className={styles.issue}>
					<CircleAlert size={14} className={styles.error} />
					<Typography
						as="span"
						variant="paragraph"
						size="small"
						weight="regular"
						color="inherit"
						textOverflow="wrap"
					>
						{issueText(issue)}
					</Typography>
				</li>
			))}
			{warnings.map((issue) => (
				<li key={issueKey(issue)} className={styles.issue}>
					<TriangleAlert size={14} className={styles.warning} />
					<Typography
						as="span"
						variant="paragraph"
						size="small"
						weight="regular"
						color="inherit"
						textOverflow="wrap"
					>
						{issueText(issue)}
					</Typography>
				</li>
			))}
		</ul>
	);
}

export default PreviewIssues;
