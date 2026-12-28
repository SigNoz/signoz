import { PANEL_TYPES } from 'constants/queryBuilder';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

import type { ActionEnvironment } from '../types';

export function fakeActionEnvironment(
	query: Query,
	overrides: Partial<ActionEnvironment> = {},
): ActionEnvironment {
	return {
		dashboardId: 'd1',
		panelType: PANEL_TYPES.TIME_SERIES,
		links: [],
		query,
		resolvedQuery: query,
		isResolving: false,
		openView: jest.fn(),
		navigate: jest.fn(),
		openUrl: jest.fn(),
		timeRange: { startMs: 1_000, endMs: 2_000 },
		variables: {
			all: [],
			selection: {},
			setSelection: jest.fn(),
			create: jest.fn().mockResolvedValue(undefined),
			isEditable: true,
		},
		close: jest.fn(),
		...overrides,
	};
}
