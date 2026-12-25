import { TabRoutes } from 'components/RouteTab/types';
import ROUTES from 'constants/routes';
import { Compass } from '@signozhq/icons';

import styles from './AuditLogsModule.module.scss';

import { AuditLogsExplorer } from './lazyTabs';

export const auditLogsExplorer: TabRoutes = {
	Component: AuditLogsExplorer,
	name: (
		<div className={styles.tabItem}>
			<Compass size={16} /> Explorer
		</div>
	),
	route: ROUTES.AUDIT_LOGS,
	key: ROUTES.AUDIT_LOGS,
};
