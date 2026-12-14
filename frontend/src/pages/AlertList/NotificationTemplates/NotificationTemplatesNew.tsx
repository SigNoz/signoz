import { Skeleton } from '@signozhq/ui/skeleton';
import BackHeader from 'components/BackHeader/BackHeader';
import { withAuthZPage } from 'lib/authz/components/withAuthZ/withAuthZPage';
import { navigate } from 'lib/router/navigation';

import TemplateForm from './components/TemplateForm/TemplateForm';
import {
	NOTIFICATION_TEMPLATES_LIST_ROUTE,
	TEMPLATE_CREATE_CHECKS,
} from './constants';

import styles from './NotificationTemplatesNew.module.scss';

const backToList = (): void =>
	navigate(NOTIFICATION_TEMPLATES_LIST_ROUTE, { replace: true });

function NotificationTemplatesNew(): JSX.Element {
	return (
		<div className={styles.page}>
			<BackHeader
				backLabel="All templates"
				backRoute={NOTIFICATION_TEMPLATES_LIST_ROUTE}
				title="New template"
				testId="template-new-header"
			/>
			<TemplateForm onDone={backToList} />
		</div>
	);
}

export default withAuthZPage(NotificationTemplatesNew, {
	checks: TEMPLATE_CREATE_CHECKS,
	fallbackOnLoading: (
		<div className={styles.loading}>
			<Skeleton active paragraph={{ rows: 8 }} />
		</div>
	),
});
