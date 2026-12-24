import * as Sentry from '@sentry/react';
import { ErrorCodeDTO } from '@signozhq/noz-client';
import { setAIBackendUrl } from 'api/AIAPIInstance';
import { ConnectorAuthModeDTO } from 'api/ai-assistant/connectors.types';
import { createErrorResponse, rest, server } from 'mocks-server/server';
import { act, AllTheProviders, renderHook, waitFor } from 'tests/test-utils';

import {
	AI_BACKEND_URL,
	CONFIG_GENERATION,
	CONNECTION_ID,
	CONNECTORS_URL,
} from '../../__tests__/fixtures';
import {
	useConnectorCatalog,
	useConnectorConnectionDetail,
	useConnectorConnections,
	useCreateConnectorConnection,
	useDeleteConnectorConnection,
	useRefreshConnectorConnection,
	useTestConnectorConnection,
	useUpdateConnectorConnection,
} from '../useConnectors';

jest.mock('@sentry/react', () => ({
	...jest.requireActual('@sentry/react'),
	captureException: jest.fn(),
}));

const mockCaptureException = jest.mocked(Sentry.captureException);

function wrapper({ children }: { children: React.ReactNode }): JSX.Element {
	return <AllTheProviders>{children}</AllTheProviders>;
}

function reportedWith(
	operation: string,
): Parameters<typeof Sentry.captureException> {
	return [expect.any(Error), { tags: { feature: 'noz', operation } }];
}

const QUERIES: [string, () => unknown][] = [
	['listConnectorCatalog', useConnectorCatalog],
	['listConnectorConnections', useConnectorConnections],
	[
		'getConnectorConnection',
		(): unknown => useConnectorConnectionDetail(CONNECTION_ID),
	],
];

const MUTATIONS: [string, () => () => Promise<unknown>][] = [
	[
		'createConnectorConnection',
		(): (() => Promise<unknown>) => {
			const { mutateAsync } = useCreateConnectorConnection();
			return () =>
				mutateAsync({
					body: {
						connectorKey: 'datadog',
						displayName: 'Datadog Prod',
						authMode: ConnectorAuthModeDTO.api_app_key,
						credentials: { api_key: 'dd-api-key' },
					},
				});
		},
	],
	[
		'updateConnectorConnection',
		(): (() => Promise<unknown>) => {
			const { mutateAsync } = useUpdateConnectorConnection();
			return () =>
				mutateAsync({
					connectionId: CONNECTION_ID,
					body: { enabled: false },
					configGeneration: CONFIG_GENERATION,
				});
		},
	],
	[
		'deleteConnectorConnection',
		(): (() => Promise<unknown>) => {
			const { mutateAsync } = useDeleteConnectorConnection();
			return () =>
				mutateAsync({
					connectionId: CONNECTION_ID,
					configGeneration: CONFIG_GENERATION,
				});
		},
	],
	[
		'testConnectorConnection',
		(): (() => Promise<unknown>) => {
			const { mutateAsync } = useTestConnectorConnection();
			return () => mutateAsync({ connectionId: CONNECTION_ID });
		},
	],
	[
		'refreshConnectorConnection',
		(): (() => Promise<unknown>) => {
			const { mutateAsync } = useRefreshConnectorConnection();
			return () => mutateAsync(CONNECTION_ID);
		},
	],
];

describe('connector requests', () => {
	beforeAll(() => setAIBackendUrl(AI_BACKEND_URL));
	afterAll(() => setAIBackendUrl(null));

	beforeEach(() => {
		jest.spyOn(console, 'error').mockImplementation(() => {});
		server.use(
			rest.all(
				`${CONNECTORS_URL}/*`,
				createErrorResponse(500, ErrorCodeDTO.internal_error, 'boom'),
			),
		);
	});

	afterEach(() => {
		jest.restoreAllMocks();
		mockCaptureException.mockClear();
	});

	it.each(QUERIES)('reports a failed %s', async (operation, useQueryHook) => {
		renderHook(useQueryHook, { wrapper });

		await waitFor(() =>
			expect(mockCaptureException).toHaveBeenCalledWith(
				...reportedWith(operation),
			),
		);
	});

	it.each(MUTATIONS)('reports a failed %s', async (operation, useMutate) => {
		const { result } = renderHook(useMutate, { wrapper });

		await act(async () => {
			await result.current().catch(() => undefined);
		});

		expect(mockCaptureException).toHaveBeenCalledWith(...reportedWith(operation));
	});
});
