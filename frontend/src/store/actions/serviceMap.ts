import api from 'api';
import { IResourceAttribute } from 'hooks/useResourceAttribute/types';
import { convertRawQueriesToTraceSelectedTags } from 'hooks/useResourceAttribute/utils';
// eslint-disable-next-line no-restricted-imports
import { Dispatch } from 'redux';
import { GlobalTime } from 'types/actions/globalTime';

import { ActionTypes } from './types';

export interface ServiceMapStore {
	items: ServicesMapItem[];
	loading: boolean;
}

export interface ServicesMapItem {
	parent: string;
	child: string;
	callCount: number;
	callRate: number;
	errorRate: number;
	p99: number;
}

export interface ServiceMapItemAction {
	type: ActionTypes.getServiceMapItems;
	payload: ServicesMapItem[];
}

export interface ServiceMapLoading {
	type: ActionTypes.serviceMapLoading;
	payload: {
		loading: ServiceMapStore['loading'];
	};
}

export const getDetailedServiceMapItems =
	(globalTime: GlobalTime, queries: IResourceAttribute[]) =>
	async (
		dispatch: Dispatch<ServiceMapItemAction | ServiceMapLoading>,
	): Promise<void> => {
		const start = `${globalTime.minTime}`;
		const end = `${globalTime.maxTime}`;

		const serviceMapPayload = {
			start,
			end,
			tags: convertRawQueriesToTraceSelectedTags(queries),
		};
		const [dependencyGraphResponse] = await Promise.all([
			api.post<ServicesMapItem[]>(`/dependency_graph`, serviceMapPayload),
		]);

		dispatch({
			type: ActionTypes.getServiceMapItems,
			payload: dependencyGraphResponse.data,
		});

		dispatch({
			type: ActionTypes.serviceMapLoading,
			payload: {
				loading: false,
			},
		});
	};
