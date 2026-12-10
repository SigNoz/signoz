import { useCallback } from 'react';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';

import { AI_CONNECTORS_PARAMS } from '../constants';

const SELECTED_CONNECTION_PARSERS = {
	[AI_CONNECTORS_PARAMS.CONNECTION]: parseAsString,
	[AI_CONNECTORS_PARAMS.TOOL_SEARCH]: parseAsString,
	[AI_CONNECTORS_PARAMS.TOOL_POLICY]: parseAsString,
	[AI_CONNECTORS_PARAMS.TOOL_PAGE]: parseAsInteger,
};

interface UseSelectedConnectionReturn {
	connectionId: string | null;
	openConnection: (connectionId: string) => void;
	closeConnection: () => void;
}

export function useSelectedConnection(): UseSelectedConnectionReturn {
	const [params, setParams] = useQueryStates(SELECTED_CONNECTION_PARSERS, {
		history: 'push',
	});

	const openConnection = useCallback(
		(connectionId: string): void => {
			void setParams({ [AI_CONNECTORS_PARAMS.CONNECTION]: connectionId });
		},
		[setParams],
	);

	// The tool list's search, filter and page belong to the connection, so closing drops them too.
	const closeConnection = useCallback((): void => {
		void setParams({
			[AI_CONNECTORS_PARAMS.CONNECTION]: null,
			[AI_CONNECTORS_PARAMS.TOOL_SEARCH]: null,
			[AI_CONNECTORS_PARAMS.TOOL_POLICY]: null,
			[AI_CONNECTORS_PARAMS.TOOL_PAGE]: null,
		});
	}, [setParams]);

	return {
		connectionId: params[AI_CONNECTORS_PARAMS.CONNECTION],
		openConnection,
		closeConnection,
	};
}
