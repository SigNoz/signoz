import { useCallback, useRef, useState } from 'react';
import { BellRing, BookOpen, Eye } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Tabs } from '@signozhq/ui/tabs';
import type { PreviewIssue } from 'api/notificationTemplates/types';
import { useTemplatePreview } from 'api/notificationTemplates/useTemplatePreview';
import type { MarkdownEditorHandle } from 'components/MarkdownEditor/types';
import { useCreateAlertState } from 'container/CreateAlert/context';
import NotificationTemplateEditor from 'pages/AlertList/NotificationTemplates/components/NotificationTemplateEditor/NotificationTemplateEditor';
import type { NotificationTemplate } from 'pages/AlertList/NotificationTemplates/types';

import TemplatePreviewPanel from './TemplatePreviewPanel';
import TemplatesLibraryDrawer from './TemplatesLibraryDrawer';
import useDefaultTemplateBody from './useDefaultTemplateBody';
import useRuleTemplateVariables from './useRuleTemplateVariables';
import useTemplateRule from './useTemplateRule';

import styles from './NotificationBodyEditor.module.scss';

const MESSAGE_TAB = 'message';
const PREVIEW_TAB = 'preview';
const NO_ISSUES: PreviewIssue[] = [];

interface NotificationBodyEditorProps {
	value: string;
	onChange: (value: string) => void;
}

/** The rule's notification body: Markdown with Go template actions. */
function NotificationBodyEditor({
	value,
	onChange,
}: NotificationBodyEditorProps): JSX.Element {
	const editorRef = useRef<MarkdownEditorHandle>(null);
	const { isEditMode } = useCreateAlertState();
	const { rule, ruleWithBody, debouncedBody } = useTemplateRule(value);
	useDefaultTemplateBody({
		alertType: rule.alertType,
		enabled: !isEditMode,
		value,
		onChange,
	});
	const { menuVariables, variables, functions } = useRuleTemplateVariables(rule);
	const hasBody = debouncedBody.trim() !== '';
	const { data: preview } = useTemplatePreview(
		{ rule: ruleWithBody, options: { status: 'firing' } },
		{ enabled: hasBody },
	);
	// An empty body has nothing to flag; don't keep the last body's underlines.
	const issues = hasBody ? preview?.data : undefined;
	const [isLibraryOpen, setIsLibraryOpen] = useState(false);

	// Through the editor rather than onChange, so ⌘Z brings the old message
	// back. The editor isn't mounted while the Preview tab is open.
	const onApplyTemplate = useCallback(
		({ body }: NotificationTemplate): void => {
			if (editorRef.current) {
				editorRef.current.run(() => ({
					text: body,
					selectionStart: body.length,
					selectionEnd: body.length,
				}));
			} else {
				onChange(body);
			}
			setIsLibraryOpen(false);
		},
		[onChange],
	);

	return (
		<div className={styles.card} data-testid="notification-template-editor">
			<Tabs
				variant="primary"
				orientation="horizontal"
				alignment="start"
				defaultValue={MESSAGE_TAB}
				noTabContentPadding
				testId="notification-template-tabs"
				tabBarEndContent={
					<Button
						type="button"
						variant="ghost"
						color="secondary"
						size="sm"
						prefix={<BookOpen size={14} />}
						testId="notification-browse-templates"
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
						children: (
							<NotificationTemplateEditor
								embedded
								editorRef={editorRef}
								value={value}
								onChange={onChange}
								variables={variables}
								functions={functions}
								menuVariables={menuVariables}
								errors={issues?.errors ?? NO_ISSUES}
								warnings={issues?.warnings ?? NO_ISSUES}
								testId="notification-body"
							/>
						),
					},
					{
						key: PREVIEW_TAB,
						label: 'Preview',
						prefixIcon: <Eye size={14} />,
						children: <TemplatePreviewPanel rule={ruleWithBody} />,
					},
				]}
			/>
			<TemplatesLibraryDrawer
				open={isLibraryOpen}
				alertType={rule.alertType}
				onClose={(): void => setIsLibraryOpen(false)}
				onApply={onApplyTemplate}
			/>
		</div>
	);
}

export default NotificationBodyEditor;
