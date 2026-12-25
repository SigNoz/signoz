import RouteTab from 'components/RouteTab';
import { TabRoutes } from 'components/RouteTab/types';
import { useAppPathname } from 'lib/router/useAppPathname';

import { auditLogsExplorer } from './constants';

import styles from './AuditLogsModule.module.scss';

const routes: TabRoutes[] = [auditLogsExplorer];

export default function AuditLogsModule(): JSX.Element {
	const pathname = useAppPathname();

	return (
		<RouteTab
			className={styles.auditLogsModule}
			routes={routes}
			activeKey={pathname}
		/>
	);
}
