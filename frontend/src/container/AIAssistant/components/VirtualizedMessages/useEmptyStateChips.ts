import { useMemo } from 'react';
import { useQuery } from 'react-query';

import { getEmptyStateChips, NO_SURFACE } from 'api/ai-assistant/chat';
import {
	type ChipDTO,
	KnownAssistantSurfaceDTO as Surface,
	KnownContextTargetKindDTO as Kind,
} from '@signozhq/noz-client';
import { useGetRuleByID } from 'api/generated/services/rules';
import { RuletypesAlertStateDTO } from 'api/generated/services/sigNoz.schemas';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';

import { useAssistantPage } from '../../pageContext/hooks/useAssistantPage';
import { reportAssistantError } from '../../utils/reportAssistantError';
import type { PagePill } from '../ChatInput/types';
import { EMPTY_STATE_CHIPS_FALLBACK } from './emptyStateChipsFallback';

interface UseEmptyStateChipsResult {
	chips: ChipDTO[];
	isLoading: boolean;
}

const requiredRoot = new Map<Surface, Kind>([
	[Surface.alertruledetail, Kind.alert],
	[Surface.dashboarddetail, Kind.dashboard],
	[Surface.dashboardpaneleditor, Kind.dashboard],
	[Surface.servicedetail, Kind.service],
	[Surface.tracedetail, Kind.trace],
]);

function chipSurface(page: PagePill | null): Surface | typeof NO_SURFACE {
	if (!page) {
		return NO_SURFACE;
	}
	const required = requiredRoot.get(page.surface);
	if (required && (page.root?.kind !== required || !page.root.resourceId)) {
		return NO_SURFACE;
	}
	return page.surface;
}

export function useEmptyStateChips(
	page: PagePill | null,
): UseEmptyStateChipsResult {
	const assistantPage = useAssistantPage();
	const surface =
		assistantPage.surface === Surface.homeoverview
			? Surface.homeoverview
			: chipSurface(page);
	const activeViewPath =
		surface === NO_SURFACE ? [] : assistantPage.activeViewPath;
	const ruleId =
		surface === Surface.alertruledetail ? page?.root?.resourceId : null;
	// Observe the rule the page loaded. Opening Noz must not fetch it again.
	const rule = useGetRuleByID(
		{ id: ruleId ?? '' },
		{ query: { enabled: false } },
	);
	const alertFiring = Boolean(
		ruleId &&
		rule.isSuccess &&
		!rule.isFetching &&
		rule.data.data.id === ruleId &&
		!rule.data.data.disabled &&
		rule.data.data.state === RuletypesAlertStateDTO.firing,
	);

	// Key by tab and firing state so late responses cannot replace the current suggestions.
	const inputs = { surface, activeViewPath, alertFiring };
	const { data, isError, isLoading } = useQuery(
		[REACT_QUERY_KEY.AI_ASSISTANT_EMPTY_STATE_CHIPS, inputs],
		({ signal }) => getEmptyStateChips(inputs, signal),
		{ onError: (err) => reportAssistantError('getEmptyStateChips', err) },
	);
	const chips = useMemo(
		() => (isError ? EMPTY_STATE_CHIPS_FALLBACK : (data ?? [])),
		[data, isError],
	);

	return { chips, isLoading };
}
