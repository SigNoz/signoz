import { NuqsAdapter } from 'nuqs/adapters/react-router/v7';
// eslint-disable-next-line no-restricted-imports
import { Provider, useSelector } from 'react-redux';
import { render } from '@testing-library/react';
import { fireEvent, screen, userEvent, waitFor } from 'tests/test-utils';
import { ENVIRONMENT } from 'constants/env';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import MockQueryClientProvider from 'providers/test/MockQueryClientProvider';
import TimezoneProvider from 'providers/Timezone';
import store from 'store';
import { TestRouter } from 'tests/router';

import '@testing-library/jest-dom';

import * as appContextHooks from '../../../providers/App/App';
import { LicenseEvent } from '../../../types/api/licensesV3/getActive';
import AllErrors from '../index';
import {
	INIT_URL_WITH_COMMON_QUERY,
	MOCK_ERROR_LIST,
	TAG_FROM_QUERY,
} from './constants';

jest.mock('hooks/useResourceAttribute', () =>
	jest.fn(() => ({
		queries: [],
	})),
);

jest.mock('react-redux', () => ({
	...jest.requireActual('react-redux'),
	useSelector: jest.fn(),
}));

jest.spyOn(appContextHooks, 'useAppContext').mockReturnValue({
	user: {
		role: 'admin',
	},
	activeLicenseV3: {
		event_queue: {
			created_at: '0',
			event: LicenseEvent.NO_EVENT,
			scheduled_at: '0',
			status: '',
			updated_at: '0',
		},
		license: {
			license_key: 'test-license-key',
			license_type: 'trial',
			org_id: 'test-org-id',
			plan_id: 'test-plan-id',
			plan_name: 'test-plan-name',
			plan_type: 'trial',
			plan_version: 'test-plan-version',
		},
	},
} as any);

function Exceptions({ initUrl }: { initUrl?: string }): JSX.Element {
	return (
		<TestRouter initialRoute={initUrl ?? '/exceptions'}>
			<NuqsAdapter>
				<TimezoneProvider>
					<Provider store={store}>
						<MockQueryClientProvider>
							<AllErrors />
						</MockQueryClientProvider>
					</Provider>
				</TimezoneProvider>
			</NuqsAdapter>
		</TestRouter>
	);
}

Exceptions.defaultProps = {
	initUrl: '/exceptions',
};

const BASE_URL = ENVIRONMENT.baseURL;
const listErrorsURL = `${BASE_URL}/api/v1/listErrors`;
const countErrorsURL = `${BASE_URL}/api/v1/countErrors`;

const postListErrorsSpy = jest.fn();

describe('Exceptions - All Errors', () => {
	beforeEach(() => {
		(useSelector as jest.Mock).mockReturnValue({
			maxTime: 1000,
			minTime: 0,
			loading: false,
		});
		server.use(
			rest.post(listErrorsURL, async (req, res, ctx) => {
				const body = await req.json();
				postListErrorsSpy(body);
				return res(ctx.status(200), ctx.json(MOCK_ERROR_LIST));
			}),
		);
		server.use(
			rest.post(countErrorsURL, (req, res, ctx) =>
				res(ctx.status(200), ctx.json(540)),
			),
		);
	});

	it('renders correctly with default props', async () => {
		render(<Exceptions />);
		const item = await screen.findByText(/redis timeout/i);
		expect(item).toBeInTheDocument();
	});

	it('should sort Error Message appropriately', async () => {
		render(<Exceptions />);
		await screen.findByText(/redis timeout/i);

		const sortButton = screen.getByTitle('Exception Type');
		const header = screen.getByRole('columnheader', { name: /exception type/i });

		// sort by ascending
		expect(header).not.toHaveAttribute('aria-sort', 'ascending');
		fireEvent.click(sortButton);
		await waitFor(() => expect(header).toHaveAttribute('aria-sort', 'ascending'));
		let queryParams = new URLSearchParams(window.location.search);
		expect(queryParams.get('order')).toBe('ascending');
		expect(queryParams.get('orderParam')).toBe('exceptionType');

		// sort by descending
		fireEvent.click(screen.getByTitle('Exception Type'));
		await waitFor(() =>
			expect(
				screen.getByRole('columnheader', { name: /exception type/i }),
			).toHaveAttribute('aria-sort', 'descending'),
		);
		queryParams = new URLSearchParams(window.location.search);
		expect(queryParams.get('order')).toBe('descending');
	});

	it('should call useQueries with exact composite query object', async () => {
		render(<Exceptions initUrl={INIT_URL_WITH_COMMON_QUERY} />);
		await screen.findByText(/redis timeout/i);
		expect(postListErrorsSpy).toHaveBeenCalledWith(
			expect.objectContaining({
				tags: TAG_FROM_QUERY,
			}),
		);
	});

	describe('pagination edge cases', () => {
		it('should navigate to page 2 when pageSize=100 and clicking next', async () => {
			const user = userEvent.setup();
			// Arrange: start with pageSize=100 and offset=0
			render(
				<Exceptions initUrl="/exceptions?pageSize=100&offset=0&order=ascending&orderParam=serviceName" />,
			);

			// Wait for initial load
			await screen.findByText(/redis timeout/i);

			await user.click(screen.getByRole('button', { name: /next page/i }));

			await waitFor(() => {
				const qp = new URLSearchParams(window.location.search);
				expect(qp.get('offset')).toBe('100');
			});
			const queryParams = new URLSearchParams(window.location.search);
			expect(queryParams.get('pageSize')).toBe('100');
			expect(queryParams.get('offset')).toBe('100');
		});

		it('initializes current page from URL (offset/pageSize)', async () => {
			// offset=100, pageSize=100 => current page should be 2
			render(
				<Exceptions initUrl="/exceptions?pageSize=100&offset=100&order=ascending&orderParam=serviceName" />,
			);
			await screen.findByText(/redis timeout/i);
			expect(screen.getByRole('button', { name: 'Page 2' })).toHaveAttribute(
				'aria-current',
				'page',
			);
			const qp = new URLSearchParams(window.location.search);
			expect(qp.get('pageSize')).toBe('100');
			expect(qp.get('offset')).toBe('100');
		});

		it('clicking a numbered page updates offset correctly', async () => {
			const user = userEvent.setup();
			// pageSize=100, click page 3 => offset = 200
			render(
				<Exceptions initUrl="/exceptions?pageSize=100&offset=0&order=ascending&orderParam=serviceName" />,
			);
			await screen.findByText(/redis timeout/i);
			await user.click(screen.getByRole('button', { name: 'Page 3' }));
			await waitFor(() => {
				const qp = new URLSearchParams(window.location.search);
				expect(qp.get('offset')).toBe('200');
			});
		});
	});
});
