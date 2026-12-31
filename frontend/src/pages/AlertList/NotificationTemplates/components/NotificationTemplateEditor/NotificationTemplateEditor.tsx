import { type RefObject, useCallback, useMemo, useRef, useState } from 'react';
import { Blocks, PanelRightClose, PanelRightOpen } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Tooltip } from '@signozhq/ui/tooltip';
import type {
	PreviewIssue,
	TemplateFunction,
	TemplateVariable,
} from 'api/notificationTemplates/types';
import MarkdownEditor from 'components/MarkdownEditor/MarkdownEditor';
import { insertBlock } from 'components/MarkdownEditor/markdownCommands';
import type {
	EditorVariable,
	MarkdownEditorHandle,
} from 'components/MarkdownEditor/types';

import {
	HELPER_BLOCKS,
	NOTIFICATION_TEMPLATE_COMMANDS,
	toMenuVariables,
} from './constants';
import { goTemplateHighlight } from './goTemplateHighlight';
import SnippetMenu from './SnippetMenu';
import TemplateHelpSidebar from './TemplateHelpSidebar';
import { TEMPLATE_LANGUAGE, templateLanguageData } from './templateLanguage';
import type { TemplateSnippet } from './types';

import styles from './NotificationTemplateEditor.module.scss';

const TEMPLATE_HIGHLIGHT = goTemplateHighlight();
const NO_ISSUES: PreviewIssue[] = [];

interface NotificationTemplateEditorProps {
	value: string;
	onChange: (value: string) => void;
	/** The body variables from the variables API, for autocomplete and the menu. */
	variables: TemplateVariable[];
	functions: TemplateFunction[];
	/** Underlined where they name a variable; from the preview API. */
	errors?: PreviewIssue[];
	warnings?: PreviewIssue[];
	/** Shown in the Insert variable menu instead of `variables`. */
	menuVariables?: EditorVariable[];
	readOnly?: boolean;
	/** Inside a card of the caller's: no border of its own, a divider on top. */
	embedded?: boolean;
	/** For callers that replace the text so ⌘Z can restore it. */
	editorRef?: RefObject<MarkdownEditorHandle>;
	placeholder?: string;
	testId?: string;
}

/** Markdown with Go template actions, for a notification template's body. */
function NotificationTemplateEditor({
	value,
	onChange,
	variables,
	functions,
	errors = NO_ISSUES,
	warnings = NO_ISSUES,
	menuVariables,
	readOnly = false,
	embedded = false,
	editorRef: outerRef,
	placeholder = 'Enter notification message…',
	testId = 'notification-template-editor',
}: NotificationTemplateEditorProps): JSX.Element {
	const ownRef = useRef<MarkdownEditorHandle>(null);
	const editorRef = outerRef ?? ownRef;
	const [isHelpOpen, setIsHelpOpen] = useState(!readOnly);
	const menu = useMemo(
		() => menuVariables ?? toMenuVariables(variables),
		[menuVariables, variables],
	);
	const extensions = useMemo(
		() => [
			TEMPLATE_HIGHLIGHT,
			TEMPLATE_LANGUAGE,
			templateLanguageData({ variables, functions, errors, warnings }),
		],
		[variables, functions, errors, warnings],
	);

	const onInsertSnippet = useCallback(
		(snippet: TemplateSnippet): void => {
			editorRef.current?.run((snapshot) =>
				insertBlock(snapshot, snippet.text, snippet.select),
			);
		},
		[editorRef],
	);

	const helpLabel = isHelpOpen ? 'Hide template help' : 'Show template help';

	return (
		<div
			className={embedded ? styles.embedded : styles.card}
			data-testid={testId}
		>
			<div className={styles.panel}>
				<div className={styles.editor}>
					<MarkdownEditor
						editorRef={editorRef}
						value={value}
						onChange={onChange}
						variables={menu}
						commands={NOTIFICATION_TEMPLATE_COMMANDS}
						extensions={extensions}
						readOnly={readOnly}
						toolbarLayout="floating"
						placeholder={placeholder}
						testId={`${testId}-markdown`}
						toolbarExtra={
							<>
								<SnippetMenu
									label="Insert block"
									icon={<Blocks size={14} />}
									snippets={HELPER_BLOCKS}
									onInsert={onInsertSnippet}
									disabled={readOnly}
									testId="template-insert-block"
									itemTestId="template-block"
								/>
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
