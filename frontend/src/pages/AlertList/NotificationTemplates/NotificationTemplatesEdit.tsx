import { useGetNotificationTemplate } from 'api/generated/services/notificationtemplates';
import { Skeleton } from '@signozhq/ui/skeleton';
import { Spinner } from '@signozhq/ui/spinner';
import { toast } from '@signozhq/ui/toast';
import BackHeader from 'components/BackHeader/BackHeader';
import ErrorEmptyState from 'components/Alerts/ErrorEmptyState';
import { withAuthZPage } from 'lib/authz/components/withAuthZ/withAuthZPage';
import { navigate } from 'lib/router/navigation';
import { useAppLocation } from 'lib/router/useAppLocation';
import CopyButton from 'periscope/components/CopyButton/CopyButton';

import TemplateForm from './components/TemplateForm/TemplateForm';
import {
	NOTIFICATION_TEMPLATES_LIST_ROUTE,
	templateReadChecks,
	templateUpdateChecks,
} from './constants';

import { templateIdFromPath, templateIdFromRoute } from './utils';

import styles from './TemplatePage.module.scss';

const backToList = (): void =>
	navigate(NOTIFICATION_TEMPLATES_LIST_ROUTE, { replace: true });

function NotificationTemplatesEdit(): JSX.Element {
	const { pathname } = useAppLocation();
	const templateId = templateIdFromPath(pathname);
	const { data, isLoading, isError, refetch } = useGetNotificationTemplate(
		{ id: templateId },
		{ query: { enabled: !!templateId } },
	);
	const template = data?.data;

	const renderBody = (): JSX.Element => {
		if (isError) {
			return (
				<ErrorEmptyState
					title="Failed to load notification template"
					onRefresh={refetch}
				/>
			);
		}
		if (isLoading || !template) {
			return (
				<div className={styles.loading}>
					<Skeleton active paragraph={{ rows: 8 }} />
				</div>
			);
		}
		return (
			<TemplateForm key={template.id} template={template} onDone={backToList} />
		);
	};

	return (
		<div className={styles.page} data-testid="template-edit-page">
			<BackHeader
				backLabel="All templates"
				backRoute={NOTIFICATION_TEMPLATES_LIST_ROUTE}
				testId="template-edit-header"
				title={
					isLoading ? (
						<Spinner
							size={16}
							aria-label="Loading template"
							testId="template-name-loading"
						/>
					) : (
						<>
							<span className="translate-safe">
								{template?.name || 'Edit Template'}
							</span>
							<CopyButton
								value={templateId}
								ariaLabel="Copy template ID"
								testId="copy-template-id"
								onCopy={(): void => {
									toast.success('Template ID copied to clipboard');
								}}
							/>
						</>
					)
				}
			/>
			{renderBody()}
		</div>
	);
}

export default withAuthZPage(NotificationTemplatesEdit, {
	// `read` opens the page; `update` only decides whether Save is enabled.
	checks: (_props, router) => templateReadChecks(templateIdFromRoute(router)),
	preloadChecks: (_props, router) =>
		templateUpdateChecks(templateIdFromRoute(router)),
	fallbackOnLoading: (
		<div className={styles.loading}>
			<Skeleton active paragraph={{ rows: 8 }} />
		</div>
	),
});
