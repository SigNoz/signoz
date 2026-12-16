import { SIGNAL_LABEL } from 'pages/AlertList/NotificationTemplates/constants';
import type { NotificationTemplate } from 'pages/AlertList/NotificationTemplates/types';
import { Badge } from '@signozhq/ui/badge';
import { Button } from '@signozhq/ui/button';
import { Typography } from '@signozhq/ui/typography';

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
			<div className={styles.badges}>
				<Badge variant="outlined" color="secondary">
					{SIGNAL_LABEL[template.alertType]}
				</Badge>
				{template.isDefault && (
					<Badge variant="outlined" color="primary">
						Default
					</Badge>
				)}
				{template.type === 'custom' && (
					<Badge variant="outlined" color="info">
						Team
					</Badge>
				)}
			</div>
			<Typography
				textOverflow="wrap"
				as="p"
				variant="paragraph"
				size="small"
				weight="regular"
				color="secondary"
			>
				{template.description}
			</Typography>
			<pre className={styles.body}>{template.body}</pre>
		</article>
	);
}

export default TemplateLibraryCard;
