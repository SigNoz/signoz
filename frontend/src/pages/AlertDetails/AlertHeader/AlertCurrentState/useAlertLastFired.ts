import { useState } from 'react';
import { useGetRuleHistoryTimeline } from 'api/generated/services/rules';
import {
	Querybuildertypesv5OrderDirectionDTO,
	RuletypesAlertStateDTO,
} from 'api/generated/services/sigNoz.schemas';

export const LAST_FIRED_LOOKBACK_DAYS = 30;
const LAST_FIRED_LOOKBACK_MS = LAST_FIRED_LOOKBACK_DAYS * 24 * 60 * 60 * 1000;

export interface UseAlertLastFiredReturn {
	lastFiredAt: number | undefined;
	isLoading: boolean;
}

export function useAlertLastFired(ruleId: string): UseAlertLastFiredReturn {
	const [end] = useState(() => Date.now());

	const { data, isLoading } = useGetRuleHistoryTimeline(
		{ id: ruleId },
		{
			start: end - LAST_FIRED_LOOKBACK_MS,
			end,
			state: RuletypesAlertStateDTO.firing,
			order: Querybuildertypesv5OrderDirectionDTO.desc,
			limit: 1,
		},
		{ query: { enabled: !!ruleId, refetchOnWindowFocus: false } },
	);

	return { lastFiredAt: data?.data?.items?.[0]?.unixMilli, isLoading };
}
