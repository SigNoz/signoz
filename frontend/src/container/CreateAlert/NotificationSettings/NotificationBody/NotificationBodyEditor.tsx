import { BellRing } from '@signozhq/icons';
import { Tabs } from '@signozhq/ui/tabs';
import NotificationTemplateEditor from 'pages/AlertList/NotificationTemplates/components/NotificationTemplateEditor/NotificationTemplateEditor';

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
	return (
		<div className={styles.card} data-testid="notification-template-editor">
			<Tabs
				variant="primary"
				orientation="horizontal"
				alignment="start"
				defaultValue={MESSAGE_TAB}
				noTabContentPadding
				testId="notification-template-tabs"
				items={[
					{
						key: MESSAGE_TAB,
						label: 'Message',
						prefixIcon: <BellRing size={14} />,
						children: (
							<NotificationTemplateEditor
								embedded
								value={value}
								onChange={onChange}
								testId="notification-body"
							/>
						),
					},
				]}
			/>
		</div>
	);
}

export default NotificationBodyEditor;
