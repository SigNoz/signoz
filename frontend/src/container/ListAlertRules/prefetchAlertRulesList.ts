import type { QueryClient } from '@tanstack/react-query';
import {
	getListRulesV3QueryKey,
	listRulesV3,
} from 'api/generated/services/rules';
import { getInitialPageSize } from 'components/TanStackTableView/fittedPageSize';
import { fetchIsGranted } from 'lib/authz/hooks/useAuthZ/fetchIsGranted';
import { RuleListChecks } from 'lib/authz/hooks/useAuthZ/permissions/rule.permissions';

import { DEFAULT_PAGE_SIZE, TABLE_STORAGE_KEY } from './constants';
import { DEFAULT_RULE_LIST_FILTER, toListRulesParams } from './utils';

const PREFETCH_STALE_TIME_MS = 10_000;

/** Loads what the alert rules list opens on: its permission and first page. */
export async function prefetchAlertRulesList(
	queryClient: QueryClient,
): Promise<void> {
	if (!(await fetchIsGranted(queryClient, RuleListChecks))) {
		return;
	}
	const params = toListRulesParams({
		filter: DEFAULT_RULE_LIST_FILTER,
		limit: getInitialPageSize(TABLE_STORAGE_KEY, DEFAULT_PAGE_SIZE),
		offset: 0,
	});
	await queryClient.prefetchQuery({
		queryKey: getListRulesV3QueryKey(params),
		// Without the signal: the page may switch to its fitted size, which would abort this.
		queryFn: () => listRulesV3(params),
		staleTime: PREFETCH_STALE_TIME_MS,
	});
}
