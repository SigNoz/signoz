import { Typography } from '@signozhq/ui/typography';

import styles from './TemplatePreviewPanel.module.scss';

interface PreviewPanelMessageProps {
	testId: string;
	children: string;
}

/** A centred line in place of the preview: nothing to show yet. */
function PreviewPanelMessage({
	testId,
	children,
}: PreviewPanelMessageProps): JSX.Element {
	return (
		<div className={styles.empty} data-testid={testId}>
			<Typography
				as="p"
				variant="paragraph"
				size="base"
				weight="regular"
				color="secondary"
				textOverflow="wrap"
			>
				{children}
			</Typography>
		</div>
	);
}

export default PreviewPanelMessage;
