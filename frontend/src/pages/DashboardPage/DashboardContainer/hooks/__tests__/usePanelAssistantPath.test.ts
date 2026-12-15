import { KnownAssistantSurfaceDTO } from '@signozhq/noz-client';
import { DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesPanelKind } from 'api/generated/services/sigNoz.schemas';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { renderHook } from 'tests/test-utils';

import { usePanelAssistantPath } from '../usePanelAssistantPath';

describe('usePanelAssistantPath', () => {
	it('adds the panel as the focused path', () => {
		renderHook(() =>
			usePanelAssistantPath({
				panelId: 'p-latency',
				spec: {
					display: { name: 'P99 latency' },
					plugin: { kind: TimeSeriesPanelKind['signoz/TimeSeriesPanel'], spec: {} },
					queries: [],
				},
			}),
		);

		expect(
			snapshotAssistantContext({
				surface: KnownAssistantSurfaceDTO.dashboarddetail,
				activeViewPath: [],
			})?.activePaths,
		).toStrictEqual([
			{
				focused: true,
				nodes: [
					{
						target: {
							kind: 'dashboard_panel',
							resourceId: 'p-latency',
							resourceName: 'P99 latency',
						},
					},
				],
			},
		]);
	});
});
