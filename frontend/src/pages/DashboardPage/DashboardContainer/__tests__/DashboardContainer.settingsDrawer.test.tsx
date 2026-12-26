import { useQuery } from '@tanstack/react-query';
import { getGetDashboardV2QueryKey } from 'api/generated/services/dashboard';
import { act, render, screen } from 'tests/test-utils';

import {
	dashboardResponse,
	STORY_DASHBOARD_ID,
} from '../../stories/__story_mockdata__/dashboard';
import DashboardContainer from '../index';
import { useDashboardStore } from '../store/useDashboardStore';

jest.mock('../DashboardSettings', () => ({
	__esModule: true,
	default: (): JSX.Element => <div data-testid="dashboard-settings" />,
}));

const QUERY_KEY = getGetDashboardV2QueryKey({ id: STORY_DASHBOARD_ID });

function Host(): JSX.Element | null {
	const { data } = useQuery({
		queryKey: QUERY_KEY,

		queryFn: () =>
			dashboardResponse({
				panels: 0,
				sectioned: false,
				variables: [],
				locked: false,
			}),
	});
	if (!data) {
		return null;
	}
	return (
		<DashboardContainer
			dashboard={data.data}
			refetch={jest.fn()}
			controls={{ dashboardActions: false }}
		/>
	);
}

describe('DashboardContainer settings drawer', () => {
	it('opens on request when the host hides the dashboard actions', async () => {
		render(<Host />);
		await screen.findByTestId('dashboard-empty-state');

		act(() => {
			useDashboardStore
				.getState()
				.requestSettings({ tab: 'Variables', addVariable: true });
		});

		await expect(
			screen.findByTestId('dashboard-settings'),
		).resolves.toBeInTheDocument();
	});
});
