import {
	DashboardtypesListOrderDTO,
	DashboardtypesListSortDTO,
	ListDashboardsForUserV2Params,
} from 'api/generated/services/sigNoz.schemas';

export const DEFAULT_LIST_PARAMS = {
	query: undefined,
	sort: DashboardtypesListSortDTO.updated_at,
	order: DashboardtypesListOrderDTO.desc,
	limit: 20,
	offset: 0,
} satisfies ListDashboardsForUserV2Params;
