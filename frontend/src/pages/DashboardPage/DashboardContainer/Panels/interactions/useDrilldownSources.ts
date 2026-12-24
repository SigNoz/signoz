import { useMemo } from 'react';

import { useDashboardStore } from '../../store/useDashboardStore';
import { resolveDrilldownSources } from './providers';
import type { ActionSource } from './providers/types';

/** The host's drilldown action sources, or the built-in ones. */
export function useDrilldownSources(): readonly ActionSource[] {
	const input = useDashboardStore((s) => s.drilldownActions);
	return useMemo(() => resolveDrilldownSources(input), [input]);
}
