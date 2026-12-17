import { useState } from 'react';
import { useGetRuleHistoryOverallStatus } from 'api/generated/services/rules';
import { RuletypesAlertStateDTO } from 'api/generated/services/sigNoz.schemas';

export const LAST_FIRED_LOOKBACK_DAYS = 30;
const LAST_FIRED_LOOKBACK_MS = LAST_FIRED_LOOKBACK_DAYS * 24 * 60 * 60 * 1000;

export interface UseAlertLastFiredReturn {
	lastFiredAt: number | undefined;
	isLoading: boolean;
	isError: boolean;
}

/** Reads the rule's overall state, which counts no-data firings and needs only rule read. */
export function useAlertLastFired(ruleId: string): UseAlertLastFiredReturn {
	const [end] = useState(() => Date.now());

	const { data, isLoading, isError } = useGetRuleHistoryOverallStatus(
		{ id: ruleId },
		{ start: end - LAST_FIRED_LOOKBACK_MS, end },
		{ query: { enabled: !!ruleId, refetchOnWindowFocus: false } },
	);

	const firing =
		data?.data?.filter(
			(window) => window.state === RuletypesAlertStateDTO.firing,
		) ?? [];

	return { lastFiredAt: firing[firing.length - 1]?.start, isLoading, isError };
}
