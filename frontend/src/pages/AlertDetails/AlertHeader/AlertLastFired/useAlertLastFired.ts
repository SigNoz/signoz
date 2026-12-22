import { useState } from 'react';
import { useGetRuleHistoryOverallStatus } from 'api/generated/services/rules';
import { RuletypesAlertStateDTO } from 'api/generated/services/sigNoz.schemas';

import { LAST_FIRED_LOOKBACK_MS } from './constants';

export interface UseAlertLastFiredReturn {
	/** Unset when the rule has not fired in the lookback, or fired before it. */
	lastFiredAt: number | undefined;
	/** The last firing started before the lookback, so its start is unknown. */
	hasFiredBeforeLookback: boolean;
	isLoading: boolean;
	isError: boolean;
}

/** Reads the rule's overall state, which counts no-data firings and needs only rule read. */
export function useAlertLastFired(ruleId: string): UseAlertLastFiredReturn {
	const [end] = useState(() => Date.now());
	const start = end - LAST_FIRED_LOOKBACK_MS;

	const { data, isLoading, isError } = useGetRuleHistoryOverallStatus(
		{ id: ruleId },
		{ start, end },
		{ query: { enabled: !!ruleId, refetchOnWindowFocus: false } },
	);

	const firingWindows =
		data?.data?.filter(
			(window) => window.state === RuletypesAlertStateDTO.firing,
		) ?? [];
	// The backend opens the first window at `start` with the state the rule was already in.
	const lastFiredAt = firingWindows[firingWindows.length - 1]?.start;
	const hasFiredBeforeLookback =
		lastFiredAt !== undefined && lastFiredAt <= start;

	return {
		lastFiredAt: hasFiredBeforeLookback ? undefined : lastFiredAt,
		hasFiredBeforeLookback,
		isLoading,
		isError,
	};
}
