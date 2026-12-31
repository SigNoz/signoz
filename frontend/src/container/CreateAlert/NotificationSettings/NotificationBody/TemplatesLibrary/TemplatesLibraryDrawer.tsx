import { Drawer } from '@signozhq/ui/drawer';
import { Spinner } from '@signozhq/ui/spinner';
import { AuthZGuardContent } from 'lib/authz/components/AuthZGuard/AuthZGuardContent';
import { TEMPLATE_LIST_CHECKS } from 'pages/AlertList/NotificationTemplates/constants';
import type { NotificationTemplate } from 'pages/AlertList/NotificationTemplates/types';

import TemplatesLibrary from './TemplatesLibrary';

import styles from './TemplatesLibraryDrawer.module.scss';

interface TemplatesLibraryDrawerProps {
	open: boolean;
	/** The body the rule has now, to mark the template it came from. */
	ruleBody: string;
	onClose: () => void;
	onApply: (template: NotificationTemplate) => void;
}

function TemplatesLibraryDrawer({
	open,
	ruleBody,
	onClose,
	onApply,
}: TemplatesLibraryDrawerProps): JSX.Element {
	return (
		<Drawer
			type="task"
			stack="overlay"
			width="wide"
			open={open}
			title="Notification templates"
			onClose={onClose}
			testId="template-library-drawer"
		>
			<div className={styles.content}>
				<AuthZGuardContent
					checks={TEMPLATE_LIST_CHECKS}
					fallbackOnLoading={
						<div className={styles.state}>
							<Spinner size="sm" />
						</div>
					}
				>
					<TemplatesLibrary ruleBody={ruleBody} onApply={onApply} />
				</AuthZGuardContent>
			</div>
		</Drawer>
	);
}

export default TemplatesLibraryDrawer;
