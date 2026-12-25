import { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import {
	fireEvent,
	screen,
	userEvent,
	waitFor,
	within,
} from 'tests/test-utils';
import ROUTES from 'constants/routes';
import { ResourceProvider } from 'hooks/useResourceAttribute';
import { IResourceAttribute } from 'hooks/useResourceAttribute/types';
import { encodeBase64 } from 'utils/base64';
import {
	fieldStringValuesResponse,
	metricFieldKeysResponse,
} from 'mocks-server/__mockdata__/fields';
import { rest, server } from 'mocks-server/server';
import { TestRouter } from 'tests/router';
import { resetTestRoute } from 'tests/router-utils';

import ResourceAttributesFilter from '../ResourceAttributesFilter';

function routeWithQueries(
	queries: IResourceAttribute[],
	pathname: string,
): string {
	if (!queries.length) {
		return pathname;
	}

	return `${pathname}?resourceAttribute=${encodeBase64(JSON.stringify(queries))}`;
}

// Base UI prevents the pointerdown of a row, and user-event 14.4 then skips the
// click, which a browser still fires.
async function pickOption(name: string): Promise<void> {
	fireEvent.click(await screen.findByRole('option', { name }));
}

function renderFilter(route: string): void {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});

	function Wrapper({ children }: { children: ReactNode }): JSX.Element {
		return (
			<QueryClientProvider client={queryClient}>
				<TestRouter initialRoute={route}>
					<ResourceProvider>{children}</ResourceProvider>
				</TestRouter>
			</QueryClientProvider>
		);
	}

	render(
		<Wrapper>
			<ResourceAttributesFilter />
		</Wrapper>,
	);
}

describe('ResourceAttributesFilter', () => {
	let keysRequests: URLSearchParams[];
	let valuesRequests: URLSearchParams[];

	beforeEach(() => {
		keysRequests = [];
		valuesRequests = [];
		server.use(
			rest.get('*/api/v1/fields/keys', (req, res, ctx) => {
				keysRequests.push(req.url.searchParams);
				return res(
					ctx.status(200),
					ctx.json(metricFieldKeysResponse(['resource_deployment.environment'])),
				);
			}),
			rest.get('*/api/v1/fields/values', (req, res, ctx) => {
				valuesRequests.push(req.url.searchParams);
				return res(
					ctx.status(200),
					ctx.json(fieldStringValuesResponse(['production', 'staging'])),
				);
			}),
		);
		resetTestRoute();
	});

	it('shows every applied filter on the service map, including ones it cannot apply', async () => {
		renderFilter(
			routeWithQueries(
				[
					{
						id: 'svc',
						tagKey: 'resource_service_name',
						operator: 'IN',
						tagValue: ['frontend'],
					},
					{
						id: 'env',
						tagKey: 'resource_deployment.environment',
						operator: 'IN',
						tagValue: ['production'],
					},
				],
				ROUTES.SERVICE_MAP,
			),
		);

		await waitFor(() =>
			expect(screen.getByText(/service\.name/)).toBeInTheDocument(),
		);
		await waitFor(() =>
			expect(
				within(screen.getByTestId('resource-environment-filter')).getByText(
					'production',
				),
			).toBeInTheDocument(),
		);
	});

	it('keeps the environment dropdown open so more than one environment can be picked', async () => {
		const user = userEvent.setup();
		renderFilter('/services');

		const environmentFilter = screen.getByTestId('resource-environment-filter');
		await user.click(environmentFilter);

		await pickOption('production');

		await waitFor(() =>
			expect(environmentFilter).toHaveAttribute('aria-expanded', 'true'),
		);

		await pickOption('staging');

		await waitFor(() => {
			const selected = within(environmentFilter)
				.getAllByText(/^(production|staging)$/)
				.map((node) => node.textContent);
			expect(selected).toStrictEqual(['production', 'staging']);
		});
	});

	it('builds a filter from a searched key, an operator and its values', async () => {
		server.use(
			rest.get('*/api/v1/fields/keys', (_req, res, ctx) =>
				res(
					ctx.status(200),
					ctx.json(
						metricFieldKeysResponse(['resource_host.name', 'resource_service.name']),
					),
				),
			),
		);
		const user = userEvent.setup();
		renderFilter('/services');

		const filter = screen.getByTestId('resource-attributes-filter');
		await user.click(filter);
		await screen.findByRole('option', { name: 'host.name' });
		await user.keyboard('host');
		expect(
			screen.queryByRole('option', { name: 'service.name' }),
		).not.toBeInTheDocument();
		await pickOption('host.name');
		await pickOption('IN');
		await pickOption('production');
		await pickOption('staging');
		await waitFor(() => expect(filter).toHaveTextContent('productionstaging'));

		await user.click(document.body);

		await expect(
			screen.findByText('production, staging'),
		).resolves.toBeInTheDocument();
		expect(filter).not.toHaveTextContent('production');
	});

	it('lists environments from the span metric on the v5 fields API', async () => {
		renderFilter('/services');

		await waitFor(() => expect(valuesRequests).toHaveLength(1));
		expect(
			keysRequests.map((params) => Object.fromEntries(params)),
		).toStrictEqual([
			{
				signal: 'metrics',
				metricName: 'signoz_calls_total',
				searchText: 'resource_deployment.environment',
			},
		]);
		expect(Object.fromEntries(valuesRequests[0])).toStrictEqual({
			signal: 'metrics',
			metricName: 'signoz_calls_total',
			name: 'resource_deployment.environment',
		});
	});
});
