import { useMemo } from 'react';
import { useQuery } from 'react-query';
import { K8sDetailsWidgetInfo } from 'container/InfraMonitoringK8sV2/Base/types';
import {
	InfraMonitoringEntity,
	VIEW_TYPES,
} from 'container/InfraMonitoringK8sV2/constants';
import { GetQueryResultsProps } from 'lib/dashboard/getQueryResults';
import { identity, noop } from 'lodash-es';
import DashboardContainer from 'pages/DashboardPage/DashboardContainer';
import {
	CHARTS_ONLY,
	withControls,
} from 'pages/DashboardPage/DashboardContainer/controls/presets';
import type { DashboardQuerySource } from 'pages/DashboardPage/DashboardContainer/store/slices/editContextSlice';

import EntityDateTimeSelector from '../EntityDateTimeSelector/EntityDateTimeSelector';
import { useEntityDetailsTime } from '../EntityDateTimeSelector/useEntityDetailsTime';
import { buildEntityDashboard } from './buildEntityDashboard';
import { getEntityDrilldownActions } from './drilldownActions';
import { ENTITY_QUERY_RUNNER } from './queryRunner';

import styles from './EntityMetrics.module.scss';

const CONTROLS = withControls(CHARTS_ONLY, {
	toolbar: false,
	panelActions: { drilldown: true },
});

interface EntityMetricsProps<T> {
	entity: T;
	entityWidgetInfo: K8sDetailsWidgetInfo[];
	getEntityQueryPayload: (
		node: T,
		start: number,
		end: number,
	) => GetQueryResultsProps[];
	queryKey: string;
	category: InfraMonitoringEntity;
	view?: string;
}

function EntityMetrics<T>({
	entity,
	entityWidgetInfo,
	getEntityQueryPayload,
	queryKey,
	category,
	view = VIEW_TYPES.METRICS,
}: EntityMetricsProps<T>): JSX.Element {
	const { selectedInterval } = useEntityDetailsTime();

	const dashboard = useMemo(
		() =>
			buildEntityDashboard(
				`infra-${queryKey}`,
				entityWidgetInfo,
				// The panels take their window from the drawer's time, not the payload.
				getEntityQueryPayload(entity, 0, 0),
			),
		[entity, entityWidgetInfo, getEntityQueryPayload, queryKey],
	);

	// Built in the frontend, never fetched: the container reads it back from this cache entry.
	const querySource = useMemo<DashboardQuerySource>(
		() => ({ queryKey: [dashboard.id, entity], select: identity }),
		[dashboard.id, entity],
	);
	useQuery(querySource.queryKey, () => dashboard, {
		initialData: dashboard,
		staleTime: Infinity,
	});

	const drilldownActions = useMemo(
		() =>
			getEntityDrilldownActions({
				category,
				view,
				selectedInterval,
				titleOf: (panelId) =>
					dashboard.spec.panels[panelId]?.spec.display.name ?? panelId,
			}),
		[category, view, selectedInterval, dashboard],
	);

	return (
		<>
			<div className={styles.metricsHeader}>
				<EntityDateTimeSelector category={category} />
			</div>
			<div className={styles.charts}>
				<DashboardContainer
					dashboard={dashboard}
					refetch={noop}
					querySource={querySource}
					readOnly
					controls={CONTROLS}
					queryRunner={ENTITY_QUERY_RUNNER}
					drilldownActions={drilldownActions}
				/>
			</div>
		</>
	);
}

export default EntityMetrics;
