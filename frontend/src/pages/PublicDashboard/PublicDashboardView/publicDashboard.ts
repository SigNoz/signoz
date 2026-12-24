import { getPublicDashboardPanelQueryRangeV2 } from 'api/generated/services/dashboard';
import {
	type DashboardtypesGettableDashboardV2DTO,
	type DashboardtypesGettablePublicDashboardDataV2DTO,
	type DashboardtypesPanelDTO,
	DashboardtypesSourceDTO,
} from 'api/generated/services/sigNoz.schemas';
import { cloneDeep, mapValues } from 'lodash-es';
import type { QueryRunner } from 'pages/DashboardPage/DashboardContainer/store/slices/editContextSlice';

function followDashboardTime(
	panel: DashboardtypesPanelDTO,
): DashboardtypesPanelDTO {
	const next = cloneDeep(panel);
	const { spec } = next.spec.plugin;
	if (spec && 'visualization' in spec) {
		delete spec.visualization?.timePreference;
	}
	return next;
}

/** The published document as `DashboardContainer` can mount it for a visitor with no session. */
export function toContainerDashboard(
	publicDashboardId: string,
	{ dashboard, publicDashboard }: DashboardtypesGettablePublicDashboardDataV2DTO,
): DashboardtypesGettableDashboardV2DTO | undefined {
	if (!dashboard) {
		return undefined;
	}
	const { spec } = dashboard;
	return {
		...dashboard,
		// The payload carries no id.
		id: publicDashboardId,
		// The assistant can't look a dashboard up by its public id; this keeps it from trying.
		source: DashboardtypesSourceDTO.system,
		spec: {
			...spec,
			// Their selectors query authenticated endpoints, and the public one substitutes nothing.
			variables: [],
			// The publisher's default range wins over the dashboard's own.
			duration: undefined,
			// A pinned range is applied by the server to every panel, whatever its own preference.
			panels: publicDashboard?.timeRangeEnabled
				? spec.panels
				: mapValues(spec.panels, followDashboardTime),
		},
	};
}

/** The query stays on the server: a panel is addressed by its key and a time range. */
export function getPublicQueryRunner(publicDashboardId: string): QueryRunner {
	return {
		key: `public-${publicDashboardId}`,
		supportsPaging: false,
		run: ({ panelId, requestPayload, signal }) =>
			getPublicDashboardPanelQueryRangeV2(
				{ id: publicDashboardId, key: panelId },
				{
					startTime: String(requestPayload.start),
					endTime: String(requestPayload.end),
				},
				signal,
			),
	};
}
