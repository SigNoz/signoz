import {
	KnownContextTargetKindDTO,
	KnownNavigationKeyDTO,
} from '@signozhq/noz-client';
import ROUTES from 'constants/routes';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import { useAppLocation } from 'lib/router/useAppLocation';

interface UseAlertDetailsAssistantContextArgs {
	ruleId: string | null;
	/** The saved name, not an unsaved rename. */
	ruleName: string | undefined;
	isError: boolean;
}

/** Adds the rule as the page's root and the open tab; no root when the rule fails to load. */
export function useAlertDetailsAssistantContext({
	ruleId,
	ruleName,
	isError,
}: UseAlertDetailsAssistantContextArgs): void {
	const { pathname } = useAppLocation();

	useAssistantContext({
		root:
			ruleId && !isError
				? {
						kind: KnownContextTargetKindDTO.alert,
						resourceId: ruleId,
						resourceName: ruleName,
					}
				: null,
		tab:
			pathname === ROUTES.ALERT_HISTORY
				? KnownNavigationKeyDTO.history
				: KnownNavigationKeyDTO.overview,
	});
}
