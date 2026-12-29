import { useCallback, useRef, useState } from 'react';
import { BellRing, BookOpen, Save } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Tabs } from '@signozhq/ui/tabs';
import type { MarkdownEditorHandle } from 'components/MarkdownEditor/types';
import { useCreateAlertState } from 'container/CreateAlert/context';
import AuthZButton from 'lib/authz/components/AuthZButton/AuthZButton';
import { TEMPLATE_CREATE_CHECKS } from 'pages/AlertList/NotificationTemplates/constants';
import NotificationTemplateEditor from 'pages/AlertList/NotificationTemplates/components/NotificationTemplateEditor/NotificationTemplateEditor';
import type { NotificationTemplate } from 'pages/AlertList/NotificationTemplates/types';
import { toAlertTypeDTO } from 'types/api/alerts/convert';

import SaveAsTemplateDialog from './SaveAsTemplateDialog';
import TemplatesLibraryDrawer from './TemplatesLibraryDrawer';
import useIsMessageUnsaved from './useIsMessageUnsaved';
import useRuleTemplateVariables from './useRuleTemplateVariables';
import useTemplateRule from './useTemplateRule';

import styles from './NotificationBodyEditor.module.scss';

const MESSAGE_TAB = 'message';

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
	const rule = useTemplateRule();
	const { menuVariables, variables, functions } = useRuleTemplateVariables(rule);
	const [isLibraryOpen, setIsLibraryOpen] = useState(false);
	const [isSaveOpen, setIsSaveOpen] = useState(false);
	const templateAlertType = toAlertTypeDTO(useCreateAlertState().alertType);
	const isUnsaved = useIsMessageUnsaved(value, templateAlertType);

	// Through the editor rather than onChange, so ⌘Z brings the old message back.
	const onApplyTemplate = useCallback(({ body }: NotificationTemplate): void => {
		editorRef.current?.run(() => ({
			text: body,
			selectionStart: body.length,
			selectionEnd: body.length,
		}));
		setIsLibraryOpen(false);
	}, []);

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
					<div className={styles.tabActions}>
						{isUnsaved && (
							<AuthZButton
								checks={TEMPLATE_CREATE_CHECKS}
								type="button"
								variant="ghost"
								color="secondary"
								size="sm"
								prefix={<Save size={14} />}
								testId="notification-save-as-template"
								onClick={(): void => setIsSaveOpen(true)}
							>
								Save as template
							</AuthZButton>
						)}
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
					</div>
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
								testId="notification-body"
							/>
						),
					},
				]}
			/>
			<TemplatesLibraryDrawer
				open={isLibraryOpen}
				ruleBody={value}
				onClose={(): void => setIsLibraryOpen(false)}
				onApply={onApplyTemplate}
			/>
			{isSaveOpen && (
				<SaveAsTemplateDialog
					body={value}
					alertType={templateAlertType}
					onClose={(): void => setIsSaveOpen(false)}
				/>
			)}
		</div>
	);
}

export default NotificationBodyEditor;
