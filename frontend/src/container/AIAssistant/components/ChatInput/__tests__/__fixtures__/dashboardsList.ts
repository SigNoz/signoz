import {
	type DashboardtypesListedDashboardForUserV2DTO,
	DashboardtypesSourceDTO,
	type ListDashboardsForUserV2200,
} from 'api/generated/services/sigNoz.schemas';
import { rest, server } from 'mocks-server/server';

/** Serves the @-picker one dashboard per name, with ids `d1`, `d2`, … in order. */
export function serveDashboards(names: string[]): void {
	const dashboards: DashboardtypesListedDashboardForUserV2DTO[] = names.map(
		(name, index) => ({
			id: `d${index + 1}`,
			name,
			spec: {},
			legacy: false,
			locked: false,
			orgId: 'org-1',
			pinned: false,
			schemaVersion: 'v6',
			source: DashboardtypesSourceDTO.user,
			tags: [],
		}),
	);
	const body: ListDashboardsForUserV2200 = {
		status: 'success',
		data: { dashboards, reservedKeywords: [], tags: [], total: names.length },
	};
	server.use(
		rest.get('*/api/v2/users/me/dashboards', (_req, res, ctx) =>
			res(ctx.json(body)),
		),
	);
}
