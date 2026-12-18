import { useCallback, useMemo, useRef, useState } from 'react';
import { PanelRightClose, PanelRightOpen } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Tooltip } from '@signozhq/ui/tooltip';
import type { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';
import MarkdownEditor from 'components/MarkdownEditor/MarkdownEditor';
import { insertBlock } from 'components/MarkdownEditor/markdownCommands';
import type { MarkdownEditorHandle } from 'components/MarkdownEditor/types';

import { bodyVariablesFor, NOTIFICATION_TEMPLATE_COMMANDS } from './constants';
import { goTemplateHighlight } from './goTemplateHighlight';
import HelperBlocksMenu from './HelperBlocksMenu';
import TemplateHelpSidebar from './TemplateHelpSidebar';
import { templateLanguage } from './templateLanguage';
import type { TemplateSnippet } from './types';

import styles from './NotificationTemplateEditor.module.scss';

const TEMPLATE_HIGHLIGHT = goTemplateHighlight();

interface NotificationTemplateEditorProps {
	value: string;
	onChange: (value: string) => void;
	/** Picks the signal's link variable for autocomplete. */
	alertType: RuletypesAlertTypeDTO;
	readOnly?: boolean;
	placeholder?: string;
	testId?: string;
}

/** Markdown with Go template actions, for a notification template's body. */
function NotificationTemplateEditor({
	value,
	onChange,
	alertType,
	readOnly = false,
	placeholder = 'Enter notification message…',
	testId = 'notification-template-editor',
}: NotificationTemplateEditorProps): JSX.Element {
	const editorRef = useRef<MarkdownEditorHandle>(null);
	const [isHelpOpen, setIsHelpOpen] = useState(!readOnly);
	const variables = useMemo(() => bodyVariablesFor(alertType), [alertType]);
	const extensions = useMemo(
		() => [TEMPLATE_HIGHLIGHT, templateLanguage(variables)],
		[variables],
	);

	const onInsertSnippet = useCallback((snippet: TemplateSnippet): void => {
		editorRef.current?.run((snapshot) =>
			insertBlock(snapshot, snippet.text, snippet.select),
		);
	}, []);

	const helpLabel = isHelpOpen ? 'Hide template help' : 'Show template help';

	return (
		<div className={styles.card} data-testid={testId}>
			<div className={styles.panel}>
				<div className={styles.editor}>
					<MarkdownEditor
						editorRef={editorRef}
						value={value}
						onChange={onChange}
						variables={variables}
						commands={NOTIFICATION_TEMPLATE_COMMANDS}
						extensions={extensions}
						readOnly={readOnly}
						toolbarLayout="floating"
						placeholder={placeholder}
						testId={`${testId}-markdown`}
						toolbarExtra={
							<>
								<HelperBlocksMenu onInsert={onInsertSnippet} disabled={readOnly} />
								<Tooltip title={helpLabel}>
									<Button
										type="button"
										variant="ghost"
										color="secondary"
										size="sm"
										icon
										aria-label={helpLabel}
										aria-pressed={isHelpOpen}
										testId="template-help-toggle"
										onClick={(): void => setIsHelpOpen((open) => !open)}
									>
										{isHelpOpen ? (
											<PanelRightClose size={14} />
										) : (
											<PanelRightOpen size={14} />
										)}
									</Button>
								</Tooltip>
							</>
						}
					/>
				</div>
				{isHelpOpen && (
					<TemplateHelpSidebar
						onInsertExample={onInsertSnippet}
						disabled={readOnly}
					/>
				)}
			</div>
		</div>
	);
}

export default NotificationTemplateEditor;
