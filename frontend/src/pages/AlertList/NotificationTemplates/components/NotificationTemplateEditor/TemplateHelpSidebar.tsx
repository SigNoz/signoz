import { Typography } from '@signozhq/ui/typography';

import AddExampleMenu from './AddExampleMenu';
import { TEMPLATE_HELP_SECTIONS } from './templateHelp';
import type { TemplateSnippet } from './types';

import styles from './TemplateHelpSidebar.module.scss';

interface TemplateHelpSidebarProps {
	onInsertExample: (snippet: TemplateSnippet) => void;
	disabled: boolean;
}

function TemplateHelpSidebar({
	onInsertExample,
	disabled,
}: TemplateHelpSidebarProps): JSX.Element {
	return (
		<aside className={styles.sidebar} data-testid="template-help-sidebar">
			<div className={styles.header}>
				<Typography
					variant="paragraph"
					size="base"
					weight="medium"
					color="main"
					as="span"
					textOverflow="wrap"
				>
					Template help
				</Typography>
				<AddExampleMenu onInsert={onInsertExample} disabled={disabled} />
			</div>
			<div className={styles.sections}>
				{TEMPLATE_HELP_SECTIONS.map((section) => (
					<section
						key={section.id}
						className={styles.section}
						data-testid={`template-help-${section.id}`}
					>
						<Typography
							variant="uppercase"
							size="small"
							weight="bold"
							color="tertiary"
							as="h4"
							textOverflow="wrap"
						>
							{section.title}
						</Typography>
						<dl className={styles.list}>
							{section.items.map((item) => (
								<div key={item.syntax} className={styles.item}>
									<dt className={styles.syntax}>
										<code>{item.syntax}</code>
									</dt>
									<dd className={styles.label}>{item.label}</dd>
								</div>
							))}
						</dl>
					</section>
				))}
			</div>
		</aside>
	);
}

export default TemplateHelpSidebar;
