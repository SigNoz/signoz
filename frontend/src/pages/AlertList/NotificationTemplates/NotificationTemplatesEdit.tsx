import { Skeleton } from '@signozhq/ui/skeleton';
import BackHeader from 'components/BackHeader/BackHeader';
import ErrorEmptyState from 'components/Alerts/ErrorEmptyState';
import ROUTES from 'constants/routes';
import { withAuthZPage } from 'lib/authz/components/withAuthZ/withAuthZPage';
import { matchRoute } from 'lib/router/matchRoute';
import { navigate } from 'lib/router/navigation';
import { useAppLocation } from 'lib/router/useAppLocation';

import TemplateForm from './components/TemplateForm/TemplateForm';
import {
	NOTIFICATION_TEMPLATES_LIST_ROUTE,
	TEMPLATE_LIST_CHECKS,
	TEMPLATE_UPDATE_CHECKS,
} from './constants';
import { useNotificationTemplate } from './hooks/useNotificationTemplate';

import styles from './TemplatePage.module.scss';

const backToList = (): void =>
	navigate(NOTIFICATION_TEMPLATES_LIST_ROUTE, { replace: true });

function NotificationTemplatesEdit(): JSX.Element {
	const { pathname } = useAppLocation();
	const templateId =
		matchRoute<'templateId'>(pathname, ROUTES.NOTIFICATION_TEMPLATES_EDIT)?.params
			?.templateId ?? '';
	const { data, isLoading, isError, refetch } =
		useNotificationTemplate(templateId);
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
				title={template?.name ?? 'Template'}
				testId="template-edit-header"
			/>
			{renderBody()}
		</div>
	);
}

export default withAuthZPage(NotificationTemplatesEdit, {
	checks: TEMPLATE_LIST_CHECKS,
	preloadChecks: TEMPLATE_UPDATE_CHECKS,
	fallbackOnLoading: (
		<div className={styles.loading}>
			<Skeleton active paragraph={{ rows: 8 }} />
		</div>
	),
});
