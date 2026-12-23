import { useMemo } from 'react';
import cx from 'classnames';
import RouteTab from 'components/RouteTab';
import ROUTES from 'constants/routes';
import { TabRoutes } from 'components/RouteTab/types';
import { initialQueriesMap, PANEL_TYPES } from 'constants/queryBuilder';
import { useVolumeControlFeatureGate } from 'hooks/metricsExplorer/useVolumeControlFeatureGate';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { useShareBuilderUrl } from 'hooks/queryBuilder/useShareBuilderUrl';
import { DataSource } from 'types/common/queryBuilder';
import { useAppPathname } from 'lib/router/useAppPathname';

import { Explorer, Summary, VolumeControl } from './constants';

import './MetricsExplorerPage.styles.scss';

function MetricsExplorerPage(): JSX.Element {
	const pathname = useAppPathname();
	const { isVolumeControlEnabled } = useVolumeControlFeatureGate();

	const routes: TabRoutes[] = useMemo(
		() => [Summary, ...(isVolumeControlEnabled ? [VolumeControl] : []), Explorer],
		[isVolumeControlEnabled],
	);

	const { updateAllQueriesOperators } = useQueryBuilder();

	const defaultQuery = useMemo(
		() =>
			updateAllQueriesOperators(
				initialQueriesMap[DataSource.METRICS],
				PANEL_TYPES.LIST,
				DataSource.METRICS,
			),
		[updateAllQueriesOperators],
	);

	useShareBuilderUrl({ defaultValue: defaultQuery });

	return (
		<RouteTab
			className={cx('metrics-explorer-page', {
				'is-explorer-tab': pathname === ROUTES.METRICS_EXPLORER_EXPLORER,
			})}
			routes={routes}
			activeKey={pathname}
		/>
	);
}

export default MetricsExplorerPage;
