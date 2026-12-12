import {
	type ActivePathDTO,
	KnownAssistantSurfaceDTO,
} from '@signozhq/noz-client';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { renderHook } from 'tests/test-utils';

import { useMetricAssistantPath } from '../useMetricAssistantPath';

const METRIC = 'system.cpu.utilization';
const METRIC_TARGET = { kind: 'metric', resourceId: METRIC };

function activePaths(): ActivePathDTO[] | null | undefined {
	return snapshotAssistantContext({
		surface: KnownAssistantSurfaceDTO.metricsummary,
		activeViewPath: [],
	})?.activePaths;
}

describe('useMetricAssistantPath', () => {
	it('sends the metric a drawer shows as the focused path', () => {
		renderHook(() => useMetricAssistantPath(METRIC));

		expect(activePaths()).toStrictEqual([
			{ focused: true, nodes: [{ target: METRIC_TARGET }] },
		]);
	});

	it('sends nothing while no metric is open', () => {
		renderHook(() => useMetricAssistantPath(null));

		expect(activePaths()).toBeUndefined();
	});
});
