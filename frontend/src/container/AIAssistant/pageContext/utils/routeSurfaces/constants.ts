import { KnownAssistantSurfaceDTO as Surface } from '@signozhq/noz-client';
import { QueryParams } from 'constants/query';
import { INFRA_MONITORING_K8S_PARAMS_KEYS } from 'container/InfraMonitoringK8sV2/constants';

import type { SurfaceLocation, UrlSurfaceRouteKey } from '../../types';
import {
	alertListSurface,
	drawerSurface,
	settingsSurface,
} from './urlSurfaces';

export const URL_SURFACES: Record<
	UrlSurfaceRouteKey,
	(location: SurfaceLocation) => Surface | null
> = {
	LIST_ALL_ALERT: alertListSurface,
	SETTINGS: settingsSurface,
	LOGS: drawerSurface(
		QueryParams.activeLogId,
		Surface.logdetail,
		Surface.logexplorer,
	),
	INFRASTRUCTURE_MONITORING_HOSTS: drawerSurface(
		INFRA_MONITORING_K8S_PARAMS_KEYS.SELECTED_ITEM,
		Surface.infrastructurehostentity,
		Surface.infrastructurehostlist,
	),
	INFRASTRUCTURE_MONITORING_KUBERNETES: drawerSurface(
		INFRA_MONITORING_K8S_PARAMS_KEYS.SELECTED_ITEM,
		Surface.infrastructurekubernetesentity,
		Surface.infrastructurekuberneteslist,
	),
};
