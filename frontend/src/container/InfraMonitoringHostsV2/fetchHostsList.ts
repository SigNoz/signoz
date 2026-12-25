import { convertToApiError } from 'api/ErrorResponseHandlerForGeneratedAPIs';
import { listHosts } from 'api/generated/services/inframonitoring';
import {
	type InframonitoringtypesHostRecordDTO,
	InframonitoringtypesHostStatusDTO,
	InframonitoringtypesResponseTypeDTO,
	Querybuildertypesv5OrderDirectionDTO,
	type RenderErrorResponseDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { AxiosError } from 'axios';
import type {
	K8sBaseFilters,
	K8sBaseListResponse,
} from 'container/InfraMonitoringK8sV2/Base/types';

export async function fetchHostsList(
	filters: K8sBaseFilters,
	signal?: AbortSignal,
): Promise<K8sBaseListResponse<InframonitoringtypesHostRecordDTO>> {
	try {
		const { data } = await listHosts(
			{
				filter: {
					expression: filters.filter.expression,
					filterByStatus: filters.filter.filterByStatus
						? InframonitoringtypesHostStatusDTO[filters.filter.filterByStatus]
						: undefined,
				},
				groupBy: filters.groupBy?.map((g) => ({ name: g.name })),
				offset: filters.offset,
				limit: filters.limit ?? 10,
				start: filters.start,
				end: filters.end,
				orderBy: filters.orderBy
					? {
							key: { name: filters.orderBy.key.name },
							direction:
								filters.orderBy.direction === 'asc'
									? Querybuildertypesv5OrderDirectionDTO.asc
									: Querybuildertypesv5OrderDirectionDTO.desc,
						}
					: undefined,
			},
			signal,
		);

		return {
			type:
				data.type === InframonitoringtypesResponseTypeDTO.grouped_list
					? 'grouped_list'
					: 'list',
			records: data.records,
			total: data.total,
			endTimeBeforeRetention: data.endTimeBeforeRetention,
			warning: data.warning,
		};
	} catch (error) {
		return {
			type: 'list',
			records: [],
			total: 0,
			error:
				convertToApiError(error as AxiosError<RenderErrorResponseDTO>) ?? null,
		};
	}
}
