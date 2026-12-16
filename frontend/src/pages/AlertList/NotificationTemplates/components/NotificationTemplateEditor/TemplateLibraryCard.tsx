import { Button } from '@signozhq/ui/button';
import { Typography } from '@signozhq/ui/typography';

import type { NotificationTemplate } from '../../types';

import styles from './TemplatesLibraryDrawer.module.scss';

interface TemplateLibraryCardProps {
	template: NotificationTemplate;
	onApply: (template: NotificationTemplate) => void;
}

function TemplateLibraryCard({
	template,
	onApply,
}: TemplateLibraryCardProps): JSX.Element {
	return (
		<article
			className={styles.card}
			data-testid={`template-library-card-${template.id}`}
		>
			<div className={styles.cardHeader}>
				<Typography
					color="inherit"
					textOverflow="wrap"
					as="h4"
					variant="paragraph"
					size="base"
					weight="medium"
				>
					{template.name}
				</Typography>
				<Button
					type="button"
					variant="outlined"
					color="secondary"
					size="sm"
					testId={`template-library-apply-${template.id}`}
					onClick={(): void => onApply(template)}
				>
					Use template
				</Button>
			</div>
			{template.title && (
				<Typography
					textOverflow="wrap"
					as="p"
					variant="paragraph"
					size="small"
					weight="regular"
					color="secondary"
				>
					{template.title}
				</Typography>
			)}
			<pre className={styles.body}>{template.body}</pre>
		</article>
	);
}

export default TemplateLibraryCard;
