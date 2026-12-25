import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import RouteTab from 'components/RouteTab';
import { useAppPathname } from 'lib/router/useAppPathname';

import { getLogsSettingsRoute } from './config';

function LogsSettings(): JSX.Element {
	const pathname = useAppPathname();
	const { t } = useTranslation();

	const routes = useMemo(() => getLogsSettingsRoute(t), [t]);

	return <RouteTab activeKey={pathname} routes={routes} />;
}

export default LogsSettings;
