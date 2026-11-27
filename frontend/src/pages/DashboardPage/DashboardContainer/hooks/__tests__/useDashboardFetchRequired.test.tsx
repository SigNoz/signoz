import type { ReactNode } from 'react';
import { omit } from 'lodash-es';
import { QueryClient, QueryClientProvider } from 'react-query';
import { renderHook } from 'tests/test-utils';
import {
	type DashboardtypesGettableDashboardV2DTO,
	type DashboardtypesVariableDTO,
	DashboardtypesVariableEnvelopeGithubComSigNozSignozPkgTypesDashboardtypesTextVariableSpecDTOKind as TextVariableKind,
} from 'api/generated/services/sigNoz.schemas';

import { dashboardResponse } from '../../../stories/__story_mockdata__/dashboard';
import { useDashboardFetchRequired } from '../useDashboardFetchRequired';

const QUERY_KEY = ['/api/v2/dashboards/dash-1'];
const mockRefetch = jest.fn();
let mockReadOnlyDashboard: DashboardtypesGettableDashboardV2DTO | null;

jest.mock(
	'pages/DashboardPage/DashboardContainer/store/useDashboardStore',
	() => ({
		useDashboardStore: (
			selector: (s: {
				dashboardId: string;
				readOnlyDashboard: DashboardtypesGettableDashboardV2DTO | null;
				refetch: () => void;
			}) => unknown,
		): unknown =>
			selector({
				dashboardId: 'dash-1',
				readOnlyDashboard: mockReadOnlyDashboard,
				refetch: mockRefetch,
			}),
	}),
);

function textVariable(name: string): DashboardtypesVariableDTO {
	return {
		kind: TextVariableKind.TextVariable,
		spec: { name, display: { name }, value: '' },
	};
}

function dashboardWith(
	variables: DashboardtypesVariableDTO[],
): DashboardtypesGettableDashboardV2DTO {
	const { data } = dashboardResponse({
		panels: 0,
		sectioned: false,
		variables: [],
		locked: false,
	});
	return { ...data, spec: { ...data.spec, variables } };
}

function renderWithCache(
	cached?: unknown,
): ReturnType<
	typeof renderHook<ReturnType<typeof useDashboardFetchRequired>, void>
> {
	const queryClient = new QueryClient();
	if (cached !== undefined) {
		queryClient.setQueryData(QUERY_KEY, cached);
	}
	return renderHook(() => useDashboardFetchRequired(), {
		wrapper: ({ children }: { children: ReactNode }) => (
			<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
		),
	});
}

describe('useDashboardFetchRequired', () => {
	beforeEach(() => {
		mockReadOnlyDashboard = null;
	});

	it('reads the dashboards API entry on an editable mount', () => {
		const variables = [textVariable('region'), textVariable('tier')];
		const dashboard = dashboardWith(variables);

		const { result } = renderWithCache({ data: dashboard, status: 'success' });

		expect(result.current.dashboard).toBe(dashboard);
		expect(result.current.variables).toBe(variables);
		expect(result.current.refetch).toBe(mockRefetch);
	});

	it("reads the host's dashboard on a read-only mount, never the cache", () => {
		const hostDashboard = dashboardWith([textVariable('region')]);
		mockReadOnlyDashboard = hostDashboard;

		const { result } = renderWithCache();

		expect(result.current.dashboard).toBe(hostDashboard);
	});

	it('normalizes variables to an empty array when the spec has none', () => {
		const dashboard = dashboardWith([]);
		// Older payloads omit `variables`, which the generated type marks required.
		const { result } = renderWithCache({
			data: { ...dashboard, spec: omit(dashboard.spec, 'variables') },
		});

		expect(result.current.variables).toStrictEqual([]);
	});

	it('throws when the source entry is empty', () => {
		// Suppress React's expected render-error logging for this case.
		const consoleError = jest
			.spyOn(console, 'error')
			.mockImplementation(() => undefined);

		expect(() => renderWithCache()).toThrow(/outside a loaded dashboard subtree/);

		consoleError.mockRestore();
	});
});
