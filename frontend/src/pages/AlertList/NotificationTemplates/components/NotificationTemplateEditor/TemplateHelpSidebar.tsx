import { Sparkles } from '@signozhq/icons';
import { Typography } from '@signozhq/ui/typography';

import SnippetMenu from './SnippetMenu';
import { EXAMPLE_TEMPLATES, TEMPLATE_HELP_SECTIONS } from './templateHelp';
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
				<SnippetMenu
					label="Add example"
					icon={<Sparkles size={14} />}
					snippets={EXAMPLE_TEMPLATES}
					onInsert={onInsertExample}
					disabled={disabled}
					testId="template-add-example"
					itemTestId="template-example"
				/>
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
