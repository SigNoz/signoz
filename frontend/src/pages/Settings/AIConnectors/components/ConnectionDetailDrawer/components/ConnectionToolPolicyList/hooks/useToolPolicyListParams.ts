import { useCallback } from 'react';
import {
	parseAsInteger,
	parseAsString,
	parseAsStringLiteral,
	useQueryStates,
} from 'nuqs';

import type { SetPageOptions } from 'components/TanStackTableView/useTableParams';
import {
	AI_CONNECTORS_PARAMS,
	FIRST_TOOL_PAGE,
	TOOL_POLICY_FILTERS,
} from 'pages/Settings/AIConnectors/constants';
import type { ToolPolicyFilter } from 'pages/Settings/AIConnectors/types';

const TOOL_LIST_PARSERS = {
	[AI_CONNECTORS_PARAMS.TOOL_SEARCH]: parseAsString.withDefault(''),
	[AI_CONNECTORS_PARAMS.TOOL_POLICY]:
		parseAsStringLiteral(TOOL_POLICY_FILTERS).withDefault('all'),
	[AI_CONNECTORS_PARAMS.TOOL_PAGE]: parseAsInteger.withDefault(FIRST_TOOL_PAGE),
};

interface UseToolPolicyListParamsReturn {
	search: string;
	policyFilter: ToolPolicyFilter;
	page: number;
	setSearch: (search: string) => void;
	setPolicyFilter: (policyFilter: ToolPolicyFilter) => void;
	setPage: (page: number, options?: SetPageOptions) => void;
}

export function useToolPolicyListParams(): UseToolPolicyListParamsReturn {
	const [params, setParams] = useQueryStates(TOOL_LIST_PARSERS);

	// Typing replaces the entry so Back does not step through every keystroke.
	const setSearch = useCallback(
		(search: string): void => {
			void setParams(
				{
					[AI_CONNECTORS_PARAMS.TOOL_SEARCH]: search || null,
					[AI_CONNECTORS_PARAMS.TOOL_PAGE]: null,
				},
				{ history: 'replace' },
			);
		},
		[setParams],
	);

	const setPolicyFilter = useCallback(
		(policyFilter: ToolPolicyFilter): void => {
			void setParams(
				{
					[AI_CONNECTORS_PARAMS.TOOL_POLICY]: policyFilter,
					[AI_CONNECTORS_PARAMS.TOOL_PAGE]: null,
				},
				{ history: 'push' },
			);
		},
		[setParams],
	);

	const setPage = useCallback(
		(page: number, options?: SetPageOptions): void => {
			void setParams(
				{
					[AI_CONNECTORS_PARAMS.TOOL_PAGE]: page === FIRST_TOOL_PAGE ? null : page,
				},
				options,
			);
		},
		[setParams],
	);

	return {
		search: params[AI_CONNECTORS_PARAMS.TOOL_SEARCH],
		policyFilter: params[AI_CONNECTORS_PARAMS.TOOL_POLICY],
		page: params[AI_CONNECTORS_PARAMS.TOOL_PAGE],
		setSearch,
		setPolicyFilter,
		setPage,
	};
}
