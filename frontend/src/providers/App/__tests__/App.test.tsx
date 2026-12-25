import { ReactElement, ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import setLocalStorageApi from 'api/browser/localstorage/set';
import { getIsNoAuthMode, setNoAuthMode } from 'utils/noAuthMode';
import { LOCALSTORAGE } from 'constants/localStorage';
import { persistBootQueries } from 'lib/bootQueryCache';
import { SINGLE_FLIGHT_WAIT_TIME_MS } from 'lib/authz/hooks/useAuthZ/constants';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import { UserPreference } from 'types/api/preferences/preference';
import { USER_ROLES } from 'types/roles';
import {
	AUTHZ_CHECK_URL,
	authzMockResponse,
} from 'lib/authz/utils/authz-test-utils';

import { AppProvider, useAppContext } from '../App';

const MY_USER_URL = 'http://localhost/api/v2/users/me';
const MY_ORG_URL = 'http://localhost/api/v2/orgs/me';
const GLOBAL_CONFIG_URL = 'http://localhost/api/v1/global/config';

jest.mock('constants/env', () => ({
	ENVIRONMENT: { baseURL: 'http://localhost', wsURL: '' },
}));

const waitForSinglePreflightToFinish = async (): Promise<void> =>
	await new Promise((r) => setTimeout(r, SINGLE_FLIGHT_WAIT_TIME_MS));

const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			refetchOnWindowFocus: false,
			retry: false,
		},
	},
});

function createWrapper(): ({
	children,
}: {
	children: ReactNode;
}) => ReactElement {
	return function Wrapper({ children }: { children: ReactNode }): ReactElement {
		return (
			<QueryClientProvider client={queryClient}>
				<AppProvider>{children}</AppProvider>
			</QueryClientProvider>
		);
	};
}

describe('AppProvider user.role from permissions', () => {
	beforeEach(() => {
		queryClient.clear();
		setLocalStorageApi(LOCALSTORAGE.IS_LOGGED_IN, 'true');
	});

	it('sets user.role to ADMIN and hasEditPermission to true when admin permission is granted', async () => {
		server.use(
			rest.post(AUTHZ_CHECK_URL, async (req, res, ctx) => {
				const payload = await req.json();
				return res(
					ctx.status(200),
					ctx.json(authzMockResponse(payload, [true, false, false])),
				);
			}),
		);

		const wrapper = createWrapper();
		const { result } = renderHook(() => useAppContext(), { wrapper });

		await waitForSinglePreflightToFinish();

		await waitFor(
			() => {
				expect(result.current.user.role).toBe(USER_ROLES.ADMIN);
				expect(result.current.hasEditPermission).toBe(true);
			},
			{ timeout: 2000 },
		);
	});

	it('sets user.role to EDITOR and hasEditPermission to true when only editor permission is granted', async () => {
		server.use(
			rest.post(AUTHZ_CHECK_URL, async (req, res, ctx) => {
				const payload = await req.json();
				return res(
					ctx.status(200),
					ctx.json(authzMockResponse(payload, [false, true, false])),
				);
			}),
		);

		const wrapper = createWrapper();
		const { result } = renderHook(() => useAppContext(), { wrapper });

		await waitForSinglePreflightToFinish();

		await waitFor(
			() => {
				expect(result.current.user.role).toBe(USER_ROLES.EDITOR);
				expect(result.current.hasEditPermission).toBe(true);
			},
			{ timeout: 2000 },
		);
	});

	it('sets user.role to VIEWER and hasEditPermission to false when only viewer permission is granted', async () => {
		server.use(
			rest.post(AUTHZ_CHECK_URL, async (req, res, ctx) => {
				const payload = await req.json();
				return res(
					ctx.status(200),
					ctx.json(authzMockResponse(payload, [false, false, true])),
				);
			}),
		);

		const wrapper = createWrapper();
		const { result } = renderHook(() => useAppContext(), { wrapper });

		await waitForSinglePreflightToFinish();

		await waitFor(
			() => {
				expect(result.current.user.role).toBe(USER_ROLES.VIEWER);
				expect(result.current.hasEditPermission).toBe(false);
			},
			{ timeout: 2000 },
		);
	});

	it('sets user.role to ANONYMOUS and hasEditPermission to false when no role permission is granted', async () => {
		server.use(
			rest.post(AUTHZ_CHECK_URL, async (req, res, ctx) => {
				const payload = await req.json();
				return res(
					ctx.status(200),
					ctx.json(authzMockResponse(payload, [false, false, false])),
				);
			}),
		);

		const wrapper = createWrapper();
		const { result } = renderHook(() => useAppContext(), { wrapper });

		await waitForSinglePreflightToFinish();

		await waitFor(
			() => {
				expect(result.current.user.role).toBe(USER_ROLES.ANONYMOUS);
				expect(result.current.hasEditPermission).toBe(false);
			},
			{ timeout: 2000 },
		);
	});

	/**
	 * This is expected to not happen, but we'll test it just in case.
	 */
	describe('when multiple role permissions are granted', () => {
		it('prefers ADMIN over EDITOR and VIEWER when multiple role permissions are granted', async () => {
			server.use(
				rest.post(AUTHZ_CHECK_URL, async (req, res, ctx) => {
					const payload = await req.json();
					return res(
						ctx.status(200),
						ctx.json(authzMockResponse(payload, [true, true, true])),
					);
				}),
			);

			const wrapper = createWrapper();
			const { result } = renderHook(() => useAppContext(), { wrapper });

			await waitFor(
				() => {
					expect(result.current.user.role).toBe(USER_ROLES.ADMIN);
					expect(result.current.hasEditPermission).toBe(true);
				},
				{ timeout: 300 },
			);
		});

		it('prefers EDITOR over VIEWER when editor and viewer permissions are granted', async () => {
			server.use(
				rest.post(AUTHZ_CHECK_URL, async (req, res, ctx) => {
					const payload = await req.json();
					return res(
						ctx.status(200),
						ctx.json(authzMockResponse(payload, [false, true, true])),
					);
				}),
			);

			const wrapper = createWrapper();
			const { result } = renderHook(() => useAppContext(), { wrapper });

			await waitForSinglePreflightToFinish();

			await waitFor(
				() => {
					expect(result.current.user.role).toBe(USER_ROLES.EDITOR);
					expect(result.current.hasEditPermission).toBe(true);
				},
				{ timeout: 2000 },
			);
		});
	});
});

describe('AppProvider user and org data from v2 APIs', () => {
	beforeEach(() => {
		queryClient.clear();
		setLocalStorageApi(LOCALSTORAGE.IS_LOGGED_IN, 'true');
	});

	it('populates user fields from GET /api/v2/users/me', async () => {
		server.use(
			rest.get(MY_USER_URL, (_, res, ctx) =>
				res(
					ctx.status(200),
					ctx.json({
						data: {
							id: 'u-123',
							displayName: 'Test User',
							email: 'test@signoz.io',
							orgId: 'org-abc',
							isRoot: false,
							status: 'active',
						},
					}),
				),
			),
			rest.get(MY_ORG_URL, (_, res, ctx) =>
				res(
					ctx.status(200),
					ctx.json({ data: { id: 'org-abc', displayName: 'My Org' } }),
				),
			),
			rest.post(AUTHZ_CHECK_URL, async (req, res, ctx) => {
				const payload = await req.json();
				return res(
					ctx.status(200),
					ctx.json(authzMockResponse(payload, [false, false, false])),
				);
			}),
		);

		const wrapper = createWrapper();
		const { result } = renderHook(() => useAppContext(), { wrapper });

		await waitFor(
			() => {
				expect(result.current.user.id).toBe('u-123');
				expect(result.current.user.displayName).toBe('Test User');
				expect(result.current.user.email).toBe('test@signoz.io');
				expect(result.current.user.orgId).toBe('org-abc');
			},
			{ timeout: 2000 },
		);
	});

	it('sets isFetchingUser false once both user and org calls complete', async () => {
		server.use(
			rest.get(MY_USER_URL, (_, res, ctx) =>
				res(ctx.status(200), ctx.json({ data: { id: 'u-1', email: 'a@b.com' } })),
			),
			rest.get(MY_ORG_URL, (_, res, ctx) =>
				res(
					ctx.status(200),
					ctx.json({ data: { id: 'org-1', displayName: 'Org' } }),
				),
			),
			rest.post(AUTHZ_CHECK_URL, async (req, res, ctx) => {
				const payload = await req.json();
				return res(
					ctx.status(200),
					ctx.json(authzMockResponse(payload, [false, false, false])),
				);
			}),
		);

		const wrapper = createWrapper();
		const { result } = renderHook(() => useAppContext(), { wrapper });

		await waitFor(
			() => {
				expect(result.current.isFetchingUser).toBe(false);
			},
			{ timeout: 2000 },
		);
	});
});

describe('AppProvider user preferences loading state', () => {
	beforeEach(() => {
		queryClient.clear();
		setLocalStorageApi(LOCALSTORAGE.IS_LOGGED_IN, 'true');
	});

	it('keeps isFetchingUserPreferences true until the preferences are in context', async () => {
		server.use(
			rest.get(MY_USER_URL, (_, res, ctx) =>
				res(ctx.status(200), ctx.json({ data: { id: 'u-1', email: 'a@b.com' } })),
			),
			rest.get(MY_ORG_URL, (_, res, ctx) =>
				res(
					ctx.status(200),
					ctx.json({ data: { id: 'org-1', displayName: 'Org' } }),
				),
			),
			rest.get('http://localhost/api/v1/user/preferences', (_, res, ctx) =>
				res(
					ctx.status(200),
					ctx.json({
						data: [
							{
								name: 'nav_shortcuts',
								description: '',
								valueType: 'array',
								defaultValue: [],
								allowedValues: [],
								allowedScopes: ['user'],
								value: ['alerts'],
							},
						],
					}),
				),
			),
			rest.post(AUTHZ_CHECK_URL, async (req, res, ctx) => {
				const payload = await req.json();
				return res(
					ctx.status(200),
					ctx.json(authzMockResponse(payload, [false, false, false])),
				);
			}),
		);

		const snapshots: { fetching: boolean; loaded: boolean }[] = [];
		const { result } = renderHook(
			() => {
				const ctx = useAppContext();
				snapshots.push({
					fetching: ctx.isFetchingUserPreferences,
					loaded: ctx.userPreferences !== null,
				});
				return ctx;
			},
			{ wrapper: createWrapper() },
		);

		await waitFor(
			() => {
				expect(result.current.isFetchingUserPreferences).toBe(false);
			},
			{ timeout: 3000 },
		);

		expect(result.current.userPreferences).toHaveLength(1);
		expect(snapshots.filter((s) => !s.fetching && !s.loaded)).toHaveLength(0);
	});

	it('stops waiting for user preferences when /users/me fails', async () => {
		server.use(
			rest.get(MY_USER_URL, (_, res, ctx) =>
				res(ctx.status(500), ctx.json({ error: 'Internal Server Error' })),
			),
			rest.post(AUTHZ_CHECK_URL, async (req, res, ctx) => {
				const payload = await req.json();
				return res(
					ctx.status(200),
					ctx.json(authzMockResponse(payload, [false, false, false])),
				);
			}),
		);

		const { result } = renderHook(() => useAppContext(), {
			wrapper: createWrapper(),
		});

		await waitFor(
			() => {
				expect(result.current.userFetchError).toBeTruthy();
			},
			{ timeout: 3000 },
		);
		await waitFor(() =>
			expect(result.current.isFetchingUserPreferences).toBe(false),
		);
		expect(result.current.userPreferences).toBeNull();
	});
});

describe('AppProvider when authz/check fails', () => {
	beforeEach(() => {
		queryClient.clear();
		setLocalStorageApi(LOCALSTORAGE.IS_LOGGED_IN, 'true');
		server.use(
			rest.get(MY_USER_URL, (_, res, ctx) =>
				res(
					ctx.status(200),
					ctx.json({
						data: {
							id: 'u-1',
							displayName: 'Test User',
							email: 'test@signoz.io',
							orgId: 'org-1',
							isRoot: false,
							status: 'active',
						},
					}),
				),
			),
			rest.get(MY_ORG_URL, (_, res, ctx) =>
				res(
					ctx.status(200),
					ctx.json({ data: { id: 'org-1', displayName: 'Org' } }),
				),
			),
		);
	});

	it('does not set userFetchError when authz/check returns 500 (authz errors are ignored)', async () => {
		server.use(
			rest.post(AUTHZ_CHECK_URL, (_, res, ctx) =>
				res(ctx.status(500), ctx.json({ error: 'Internal Server Error' })),
			),
		);

		const wrapper = createWrapper();
		const { result } = renderHook(() => useAppContext(), { wrapper });

		await waitForSinglePreflightToFinish();

		await waitFor(
			() => {
				expect(result.current.userFetchError).toBeFalsy();
			},
			{ timeout: 2000 },
		);
	});

	it('does not set userFetchError when authz/check fails with network error (authz errors are ignored)', async () => {
		server.use(
			rest.post(AUTHZ_CHECK_URL, (_, res) => res.networkError('Network error')),
		);

		const wrapper = createWrapper();
		const { result } = renderHook(() => useAppContext(), { wrapper });

		await waitForSinglePreflightToFinish();

		await waitFor(
			() => {
				expect(result.current.userFetchError).toBeFalsy();
			},
			{ timeout: 2000 },
		);
	});
});

describe('AppProvider no-auth preflight', () => {
	beforeEach(() => {
		queryClient.clear();
	});

	afterEach(() => {
		setNoAuthMode(false);
	});

	it('sets noAuthMode singleton when impersonation is enabled', async () => {
		server.use(
			rest.get(GLOBAL_CONFIG_URL, (_, res, ctx) =>
				res(
					ctx.status(200),
					ctx.json({
						data: { identN: { impersonation: { enabled: true } } },
					}),
				),
			),
		);

		const wrapper = createWrapper();
		const { result } = renderHook(() => useAppContext(), { wrapper });

		await waitFor(
			() => {
				expect(result.current.isPreflightLoading).toBe(false);
			},
			{ timeout: 3000 },
		);

		expect(getIsNoAuthMode()).toBe(true);
	});

	it('leaves noAuthMode singleton false when impersonation is disabled', async () => {
		server.use(
			rest.get(GLOBAL_CONFIG_URL, (_, res, ctx) =>
				res(
					ctx.status(200),
					ctx.json({
						data: { identN: { impersonation: { enabled: false } } },
					}),
				),
			),
		);

		const wrapper = createWrapper();
		const { result } = renderHook(() => useAppContext(), { wrapper });

		await waitFor(
			() => {
				expect(result.current.isPreflightLoading).toBe(false);
			},
			{ timeout: 3000 },
		);

		expect(getIsNoAuthMode()).toBe(false);
	});

	it('clears stale auth tokens from localStorage and resets in-memory JWT state when impersonation is enabled', async () => {
		setLocalStorageApi(LOCALSTORAGE.AUTH_TOKEN, 'stale-access-token');
		setLocalStorageApi(LOCALSTORAGE.REFRESH_AUTH_TOKEN, 'stale-refresh-token');
		setLocalStorageApi(LOCALSTORAGE.LOGGED_IN_USER_EMAIL, 'old@example.com');
		setLocalStorageApi(LOCALSTORAGE.LOGGED_IN_USER_NAME, 'Old Name');

		server.use(
			rest.get(GLOBAL_CONFIG_URL, (_, res, ctx) =>
				res(
					ctx.status(200),
					ctx.json({
						data: { identN: { impersonation: { enabled: true } } },
					}),
				),
			),
		);

		const wrapper = createWrapper();
		const { result } = renderHook(() => useAppContext(), { wrapper });

		await waitFor(
			() => {
				expect(result.current.isPreflightLoading).toBe(false);
			},
			{ timeout: 3000 },
		);

		// localStorage cleared
		expect(localStorage.getItem(LOCALSTORAGE.AUTH_TOKEN)).toBeNull();
		expect(localStorage.getItem(LOCALSTORAGE.REFRESH_AUTH_TOKEN)).toBeNull();
		expect(localStorage.getItem(LOCALSTORAGE.LOGGED_IN_USER_EMAIL)).toBeNull();
		expect(localStorage.getItem(LOCALSTORAGE.LOGGED_IN_USER_NAME)).toBeNull();

		// in-memory JWTs reset so stale tokens don't linger in context or React Query keys
		expect(result.current.user.accessJwt).toBe('');
		expect(result.current.user.refreshJwt).toBe('');
	});

	it('transitions isPreflightLoading from true to false once preflight resolves', async () => {
		server.use(
			rest.get(GLOBAL_CONFIG_URL, (_, res, ctx) =>
				res(
					ctx.status(200),
					ctx.json({
						data: { identN: { impersonation: { enabled: false } } },
					}),
				),
			),
		);

		const wrapper = createWrapper();
		const { result } = renderHook(() => useAppContext(), { wrapper });

		expect(result.current.isPreflightLoading).toBe(true);

		await waitFor(
			() => {
				expect(result.current.isPreflightLoading).toBe(false);
			},
			{ timeout: 3000 },
		);
	});
});

describe('AppProvider isSessionPending', () => {
	const LICENSE_URL = 'http://localhost/api/v4/licenses/active';
	const FEATURES_URL = 'http://localhost/api/v1/features';
	const VERSION_URL = 'http://localhost/api/v1/version';
	const TIMESTAMP = '2026-01-01T00:00:00Z';

	const mockBootCalls = (authzDelayMs = 0): void => {
		server.use(
			rest.get(GLOBAL_CONFIG_URL, (_, res, ctx) =>
				res(ctx.status(200), ctx.json({ data: {} })),
			),
			rest.get(MY_USER_URL, (_, res, ctx) =>
				res(
					ctx.status(200),
					ctx.json({
						data: {
							id: 'u-1',
							displayName: 'Alex Example',
							email: 'alex@example.com',
							orgId: 'org-1',
							isRoot: false,
							status: 'active',
						},
					}),
				),
			),
			rest.get(LICENSE_URL, (_, res, ctx) =>
				res(
					ctx.status(200),
					ctx.json({
						data: {
							id: 'lic-1',
							status: 'valid',
							state: 'activated',
							platform: 'cloud',
							plan: {
								id: 'plan-1',
								name: 'TEAMS',
								description: '',
								isActive: true,
								createdAt: TIMESTAMP,
								updatedAt: TIMESTAMP,
							},
							eventQueue: {
								event: '',
								status: '',
								scheduledAt: TIMESTAMP,
								createdAt: TIMESTAMP,
								updatedAt: TIMESTAMP,
							},
							features: [],
							freeUntil: TIMESTAMP,
							createdAt: TIMESTAMP,
							updatedAt: TIMESTAMP,
							validFrom: 0,
							validUntil: -1,
						},
					}),
				),
			),
			rest.get(FEATURES_URL, (_, res, ctx) =>
				res(ctx.status(200), ctx.json({ status: 'success', data: [] })),
			),
			rest.post(AUTHZ_CHECK_URL, async (req, res, ctx) => {
				const payload = await req.json();
				return res(
					ctx.delay(authzDelayMs),
					ctx.status(200),
					ctx.json(authzMockResponse(payload, [true, false, false])),
				);
			}),
		);
	};

	beforeEach(() => {
		queryClient.clear();
		localStorage.clear();
	});

	it('is false for a visitor without a session, even while the preflight is loading', () => {
		mockBootCalls();

		const { result } = renderHook(() => useAppContext(), {
			wrapper: createWrapper(),
		});

		expect(result.current.isPreflightLoading).toBe(true);
		expect(result.current.isLoggedIn).toBe(false);
		expect(result.current.isSessionPending).toBe(false);
	});

	it('is true from the first render of a logged-in user and false once user, license, flags and role are loaded', async () => {
		setLocalStorageApi(LOCALSTORAGE.IS_LOGGED_IN, 'true');
		mockBootCalls();

		const { result } = renderHook(() => useAppContext(), {
			wrapper: createWrapper(),
		});

		expect(result.current.isSessionPending).toBe(true);

		await waitFor(
			() => {
				expect(result.current.isSessionPending).toBe(false);
			},
			{ timeout: 3000 },
		);

		expect(result.current.user.email).toBe('alex@example.com');
		expect(result.current.user.role).toBe(USER_ROLES.ADMIN);
		expect(result.current.activeLicense).not.toBeNull();
		expect(result.current.featureFlags).toEqual([]);
	});

	it('stays true while the role checks are in flight, with the role still unknown', async () => {
		setLocalStorageApi(LOCALSTORAGE.IS_LOGGED_IN, 'true');
		mockBootCalls(1500);

		const { result } = renderHook(() => useAppContext(), {
			wrapper: createWrapper(),
		});

		await waitFor(
			() => {
				expect(result.current.user.email).toBe('alex@example.com');
				expect(result.current.activeLicense).not.toBeNull();
				expect(result.current.featureFlags).not.toBeNull();
			},
			{ timeout: 3000 },
		);

		expect(result.current.user.role).toBe(USER_ROLES.ANONYMOUS);
		expect(result.current.isSessionPending).toBe(true);

		await waitFor(
			() => {
				expect(result.current.isSessionPending).toBe(false);
			},
			{ timeout: 3000 },
		);

		expect(result.current.user.role).toBe(USER_ROLES.ADMIN);
	});

	it('settles with the user fetch error when /users/me fails', async () => {
		setLocalStorageApi(LOCALSTORAGE.IS_LOGGED_IN, 'true');
		mockBootCalls();
		server.use(
			rest.get(MY_USER_URL, (_, res, ctx) =>
				res(ctx.status(500), ctx.json({ status: 'error' })),
			),
		);

		const { result } = renderHook(() => useAppContext(), {
			wrapper: createWrapper(),
		});

		await waitFor(
			() => {
				expect(result.current.userFetchError).toBeTruthy();
				expect(result.current.isSessionPending).toBe(false);
			},
			{ timeout: 3000 },
		);
	});

	it('requests /version only once the session has settled', async () => {
		setLocalStorageApi(LOCALSTORAGE.IS_LOGGED_IN, 'true');
		mockBootCalls(1500);
		const versionRequests = jest.fn();
		server.use(
			rest.get(VERSION_URL, (_, res, ctx) => {
				versionRequests();
				return res(
					ctx.status(200),
					ctx.json({ version: '1.0.0', ee: 'Y', setupCompleted: true }),
				);
			}),
		);

		const { result } = renderHook(() => useAppContext(), {
			wrapper: createWrapper(),
		});

		await waitFor(
			() => {
				expect(result.current.activeLicense).not.toBeNull();
				expect(result.current.featureFlags).not.toBeNull();
			},
			{ timeout: 3000 },
		);

		expect(result.current.isSessionPending).toBe(true);
		expect(versionRequests).not.toHaveBeenCalled();

		await waitFor(
			() => {
				expect(result.current.versionData?.version).toBe('1.0.0');
			},
			{ timeout: 3000 },
		);

		expect(result.current.isSessionPending).toBe(false);
		expect(versionRequests).toHaveBeenCalledTimes(1);
	});
});

describe('AppProvider with the persisted boot cache', () => {
	const LICENSE_URL = 'http://localhost/api/v4/licenses/active';
	const FEATURES_URL = 'http://localhost/api/v1/features';
	const TIMESTAMP = '2026-01-01T00:00:00Z';

	const mockBootCalls = (email: string, onAuthzCheck: () => void): void => {
		server.use(
			rest.get(GLOBAL_CONFIG_URL, (_, res, ctx) =>
				res(ctx.status(200), ctx.json({ data: {} })),
			),
			rest.get(MY_USER_URL, (_, res, ctx) =>
				res(
					ctx.delay(300),
					ctx.status(200),
					ctx.json({ data: { id: 'u-1', email, orgId: 'org-1' } }),
				),
			),
			rest.get(LICENSE_URL, (_, res, ctx) =>
				res(
					ctx.status(200),
					ctx.json({
						data: {
							id: 'lic-1',
							status: 'valid',
							state: 'activated',
							platform: 'cloud',
							plan: {
								id: 'plan-1',
								name: 'TEAMS',
								description: '',
								isActive: true,
								createdAt: TIMESTAMP,
								updatedAt: TIMESTAMP,
							},
							eventQueue: {
								event: '',
								status: '',
								scheduledAt: TIMESTAMP,
								createdAt: TIMESTAMP,
								updatedAt: TIMESTAMP,
							},
							features: [],
							freeUntil: TIMESTAMP,
							createdAt: TIMESTAMP,
							updatedAt: TIMESTAMP,
							validFrom: 0,
							validUntil: -1,
						},
					}),
				),
			),
			rest.get(FEATURES_URL, (_, res, ctx) =>
				res(ctx.status(200), ctx.json({ status: 'success', data: [] })),
			),
			rest.post(AUTHZ_CHECK_URL, async (req, res, ctx) => {
				onAuthzCheck();
				const payload = await req.json();
				return res(
					ctx.status(200),
					ctx.json(authzMockResponse(payload, [true, false, false])),
				);
			}),
		);
	};

	const wrapperFor = (
		client: QueryClient,
	): (({ children }: { children: ReactNode }) => ReactElement) =>
		function Wrapper({ children }: { children: ReactNode }): ReactElement {
			return (
				<QueryClientProvider client={client}>
					<AppProvider>{children}</AppProvider>
				</QueryClientProvider>
			);
		};

	const newClient = (): QueryClient =>
		new QueryClient({
			defaultOptions: { queries: { refetchOnWindowFocus: false, retry: false } },
		});

	beforeEach(() => {
		localStorage.clear();
		setLocalStorageApi(LOCALSTORAGE.IS_LOGGED_IN, 'true');
	});

	it('renders the restored session on the first render, then refreshes it', async () => {
		const firstVisit = newClient();
		persistBootQueries(firstVisit);
		mockBootCalls('alex@example.com', jest.fn());
		const first = renderHook(() => useAppContext(), {
			wrapper: wrapperFor(firstVisit),
		});
		await waitFor(
			() => expect(first.result.current.isSessionPending).toBe(false),
			{ timeout: 3000 },
		);
		await waitFor(
			() =>
				expect(localStorage.getItem(LOCALSTORAGE.BOOT_QUERY_CACHE)).toContain(
					'alex@example.com',
				),
			{ timeout: 3000 },
		);
		first.unmount();

		const authzChecks = jest.fn();
		mockBootCalls('alex.renamed@example.com', authzChecks);
		const reload = newClient();
		persistBootQueries(reload);
		await waitFor(() =>
			expect(reload.getQueryData(['GET_FEATURES_FLAGS'])).toBeDefined(),
		);

		const { result } = renderHook(() => useAppContext(), {
			wrapper: wrapperFor(reload),
		});

		expect(result.current.isSessionPending).toBe(false);
		expect(result.current.isPreflightLoading).toBe(false);
		expect(result.current.user.email).toBe('alex@example.com');
		expect(result.current.user.role).toBe(USER_ROLES.ADMIN);
		expect(result.current.activeLicense).not.toBeNull();
		expect(result.current.featureFlags).toEqual([]);

		await waitFor(
			() => expect(result.current.user.email).toBe('alex.renamed@example.com'),
			{ timeout: 3000 },
		);
		expect(authzChecks).toHaveBeenCalled();
	});
});

describe('AppProvider user preferences', () => {
	const USER_PREFERENCES_URL = 'http://localhost/api/v1/user/preferences';

	beforeEach(() => {
		queryClient.clear();
		localStorage.clear();
		setLocalStorageApi(LOCALSTORAGE.IS_LOGGED_IN, 'true');
	});

	it('loads without waiting for /users/me', async () => {
		server.use(
			rest.get(MY_USER_URL, (_, res, ctx) =>
				res(
					ctx.delay(2000),
					ctx.status(200),
					ctx.json({
						data: { id: 'u-1', email: 'alex@example.com', orgId: 'org-1' },
					}),
				),
			),
			rest.get(USER_PREFERENCES_URL, (_, res, ctx) =>
				res(
					ctx.status(200),
					ctx.json({
						status: 'success',
						data: [{ name: 'nav_shortcuts', value: ['logs'] }],
					}),
				),
			),
		);

		const { result } = renderHook(() => useAppContext(), {
			wrapper: createWrapper(),
		});

		await waitFor(
			() => {
				expect(result.current.isFetchingUserPreferences).toBe(false);
			},
			{ timeout: 1500 },
		);

		expect(result.current.userPreferences).toEqual([
			{ name: 'nav_shortcuts', value: ['logs'] },
		]);
		expect(result.current.user.email).toBe('');
	});

	it('writes an edited preference to the entry the boot cache saves', async () => {
		server.use(
			rest.get(USER_PREFERENCES_URL, (_, res, ctx) =>
				res(
					ctx.status(200),
					ctx.json({
						status: 'success',
						data: [
							{ name: 'nav_shortcuts', value: ['logs'] },
							{ name: 'sidenav_pinned', value: true },
						],
					}),
				),
			),
		);
		const { result } = renderHook(() => useAppContext(), {
			wrapper: createWrapper(),
		});
		await waitFor(() => {
			expect(result.current.userPreferences).toHaveLength(2);
		});

		act(() => {
			result.current.updateUserPreferenceInContext({
				name: 'nav_shortcuts',
				value: ['traces'],
			} as unknown as UserPreference);
		});

		const expected = [
			{ name: 'nav_shortcuts', value: ['traces'] },
			{ name: 'sidenav_pinned', value: true },
		];
		expect(result.current.userPreferences).toEqual(expected);
		expect(
			queryClient.getQueryData(['getAllUserPreferences', 'app-context']),
		).toMatchObject({ data: expected });
	});
});
