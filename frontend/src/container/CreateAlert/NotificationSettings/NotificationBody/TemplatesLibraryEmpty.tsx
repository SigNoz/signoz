import {
	ArrowRight,
	ArrowUpRight,
	LayoutTemplate,
	Plus,
} from '@signozhq/icons';
import { Badge } from '@signozhq/ui/badge';
import { Typography } from '@signozhq/ui/typography';
import AuthZButton from 'lib/authz/components/AuthZButton/AuthZButton';
import { TEMPLATE_CREATE_CHECKS } from 'pages/AlertList/NotificationTemplates/constants';
import type { NotificationTemplate } from 'pages/AlertList/NotificationTemplates/types';
import { isTemplateInUse } from 'pages/AlertList/NotificationTemplates/utils';

import styles from './TemplatesLibraryDrawer.module.scss';

const TEMPLATES_DOCS_URL = 'https://signoz.io/docs/setup-alerts-notification/';

interface TemplatesLibraryEmptyProps {
	/** SigNoz's own templates, offered while the team has none. */
	suggestions: NotificationTemplate[];
	ruleBody: string;
	onCreate: () => void;
	onApply: (template: NotificationTemplate) => void;
}

function TemplatesLibraryEmpty({
	suggestions,
	ruleBody,
	onCreate,
	onApply,
}: TemplatesLibraryEmptyProps): JSX.Element {
	return (
		<div className={styles.empty} data-testid="template-library-empty">
			<div className={styles.emptyBox}>
				<LayoutTemplate size={20} className={styles.emptyIcon} />
				<Typography
					as="p"
					variant="paragraph"
					size="base"
					weight="regular"
					color="secondary"
					textOverflow="wrap"
				>
					<Typography
						as="span"
						variant="paragraph"
						size="base"
						weight="medium"
						color="main"
						textOverflow="wrap"
					>
						No notification templates yet.
					</Typography>{' '}
					Create one to reuse its message across alerts.
				</Typography>
				<div className={styles.emptyActions}>
					<AuthZButton
						checks={TEMPLATE_CREATE_CHECKS}
						variant="solid"
						color="primary"
						size="md"
						prefix={<Plus size={14} />}
						onClick={onCreate}
						testId="template-library-empty-create"
					>
						New Notification Template
					</AuthZButton>
					<Typography.Link
						variant="paragraph"
						size="base"
						weight="medium"
						textOverflow="wrap"
						href={TEMPLATES_DOCS_URL}
						target="_blank"
						testId="template-library-learn-more"
					>
						<span className={styles.learnMore}>
							Learn more <ArrowUpRight size={14} />
						</span>
					</Typography.Link>
				</div>
			</div>

			{suggestions.length > 0 && (
				<>
					<div className={styles.divider}>
						<Typography
							as="span"
							variant="label"
							size="small"
							weight="medium"
							color="secondary"
							textOverflow="wrap"
						>
							OR USE THESE TEMPLATES
						</Typography>
					</div>
					<div className={styles.suggestions}>
						{suggestions.map((template) => (
							<button
								key={template.id}
								type="button"
								className={styles.suggestion}
								onClick={(): void => onApply(template)}
								data-testid={`template-library-suggestion-${template.id}`}
							>
								<span className={styles.suggestionText}>
									<span className={styles.suggestionTitle}>
										<Typography
											as="span"
											variant="paragraph"
											size="base"
											weight="medium"
											color="main"
											textOverflow="wrap"
										>
											{template.name}
										</Typography>
										{isTemplateInUse(template, ruleBody) && (
											<Badge
												variant="outlined"
												color="success"
												testId={`template-library-suggestion-${template.id}-in-use`}
											>
												In use
											</Badge>
										)}
									</span>
									<Typography
										as="span"
										variant="paragraph"
										size="small"
										weight="regular"
										color="secondary"
										textOverflow="wrap"
									>
										{template.description}
									</Typography>
								</span>
								<ArrowRight size={16} />
							</button>
						))}
					</div>
				</>
			)}
		</div>
	);
}

export default TemplatesLibraryEmpty;
