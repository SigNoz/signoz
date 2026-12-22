import { useMemo } from 'react';

import { useDashboardStore } from '../../store/useDashboardStore';
import { type ActionSource, resolveDrilldownActions } from './providers';

/** The host's drilldown action sources, or the built-in ones. */
export function useDrilldownActions(): readonly ActionSource[] {
	const input = useDashboardStore((s) => s.drilldownActions);
	return useMemo(() => resolveDrilldownActions(input), [input]);
}
