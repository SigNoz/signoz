import { useCallback, useRef, useState } from 'react';
import {
	BellRing,
	BookOpen,
	Eye,
	PanelRightClose,
	PanelRightOpen,
} from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Tabs } from '@signozhq/ui/tabs';
import { Tooltip } from '@signozhq/ui/tooltip';
import MarkdownEditor from 'components/MarkdownEditor/MarkdownEditor';
import { insertBlock } from 'components/MarkdownEditor/markdownCommands';
import type { MarkdownEditorHandle } from 'components/MarkdownEditor/types';

import type { NotificationTemplate } from '../../types';
import {
	ALERT_TEMPLATE_VARIABLES,
	NOTIFICATION_TEMPLATE_COMMANDS,
} from './constants';
import { goTemplateHighlight } from './goTemplateHighlight';
import HelperBlocksMenu from './HelperBlocksMenu';
import TemplateHelpSidebar from './TemplateHelpSidebar';
import TemplatePreviewPanel from './TemplatePreviewPanel';
import TemplatesLibraryDrawer from './TemplatesLibraryDrawer';
import { TEMPLATE_LANGUAGE } from './templateLanguage';
import type { TemplateSnippet } from './types';

import styles from './NotificationTemplateEditor.module.scss';

const EXTENSIONS = [goTemplateHighlight(), TEMPLATE_LANGUAGE];
const MESSAGE_TAB = 'message';
const PREVIEW_TAB = 'preview';

interface NotificationTemplateEditorProps {
	value: string;
	onChange: (value: string) => void;
	/** The template's title, rendered in the preview. */
	title: string;
	/** Called with the picked template after its body is applied. */
	onApplyTemplate: (template: NotificationTemplate) => void;
	/** The template being edited, left out of Browse templates. */
	templateId?: string;
	placeholder?: string;
	testId?: string;
}

/** Markdown with Go template actions, for a notification template's body. */
function NotificationTemplateEditor({
	value,
	onChange,
	title,
	onApplyTemplate,
	templateId,
	placeholder = 'Enter notification message…',
	testId = 'notification-template-editor',
}: NotificationTemplateEditorProps): JSX.Element {
	const editorRef = useRef<MarkdownEditorHandle>(null);
	const [isHelpOpen, setIsHelpOpen] = useState(true);
	const [isLibraryOpen, setIsLibraryOpen] = useState(false);

	const onInsertSnippet = useCallback((snippet: TemplateSnippet): void => {
		editorRef.current?.run((snapshot) =>
			insertBlock(snapshot, snippet.text, snippet.select),
		);
	}, []);

	// Through the editor rather than onChange, so ⌘Z brings the old body back.
	// The editor isn't mounted while the Preview tab is open.
	const onApply = useCallback(
		(template: NotificationTemplate): void => {
			const { body } = template;
			if (editorRef.current) {
				editorRef.current.run(() => ({
					text: body,
					selectionStart: body.length,
					selectionEnd: body.length,
				}));
			} else {
				onChange(body);
			}
			onApplyTemplate(template);
			setIsLibraryOpen(false);
		},
		[onApplyTemplate, onChange],
	);

	const helpLabel = isHelpOpen ? 'Hide template help' : 'Show template help';

	const messagePanel = (
		<div className={styles.panel}>
			<div className={styles.editor}>
				<MarkdownEditor
					editorRef={editorRef}
					value={value}
					onChange={onChange}
					variables={ALERT_TEMPLATE_VARIABLES}
					commands={NOTIFICATION_TEMPLATE_COMMANDS}
					extensions={EXTENSIONS}
					toolbarLayout="floating"
					placeholder={placeholder}
					testId={`${testId}-markdown`}
					toolbarExtra={
						<>
							<HelperBlocksMenu onInsert={onInsertSnippet} disabled={false} />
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
				<TemplateHelpSidebar onInsertExample={onInsertSnippet} disabled={false} />
			)}
		</div>
	);

	return (
		<div className={styles.card} data-testid={testId}>
			<Tabs
				variant="primary"
				orientation="horizontal"
				alignment="start"
				defaultValue={MESSAGE_TAB}
				noTabContentPadding
				testId="template-body-tabs"
				tabBarEndContent={
					<Button
						type="button"
						variant="ghost"
						color="secondary"
						size="sm"
						prefix={<BookOpen size={14} />}
						testId="template-browse"
						onClick={(): void => setIsLibraryOpen(true)}
					>
						Browse templates
					</Button>
				}
				items={[
					{
						key: MESSAGE_TAB,
						label: 'Message',
						prefixIcon: <BellRing size={14} />,
						children: messagePanel,
					},
					{
						key: PREVIEW_TAB,
						label: 'Preview',
						prefixIcon: <Eye size={14} />,
						children: <TemplatePreviewPanel title={title} body={value} />,
					},
				]}
			/>
			<TemplatesLibraryDrawer
				open={isLibraryOpen}
				excludeId={templateId}
				onClose={(): void => setIsLibraryOpen(false)}
				onApply={onApply}
			/>
		</div>
	);
}

export default NotificationTemplateEditor;
