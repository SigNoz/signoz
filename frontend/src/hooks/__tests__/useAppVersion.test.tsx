import { HelmetProvider } from 'react-helmet-async';
import AppLayout from 'container/AppLayout';
import Version from 'container/Version';
import { useAppVersion } from 'hooks/useAppVersion';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import { CmdKProvider } from 'providers/cmdKProvider';
import { AllTheProviders, render, renderHook, waitFor } from 'tests/test-utils';

const VERSION_URL = 'http://localhost/api/v1/version';
const LATEST_URL = 'https://api.github.com/repos/signoz/signoz/releases/latest';

const versionRequests = jest.fn();
const latestRequests = jest.fn();

const versionHandlers = (status: number): ReturnType<typeof rest.get>[] => [
	rest.get(VERSION_URL, (_req, res, ctx) => {
		versionRequests();
		return res(
			ctx.status(status),
			ctx.json({ version: 'v1.0.0', ee: 'Y', setupCompleted: true }),
		);
	}),
	rest.get(LATEST_URL, (_req, res, ctx) => {
		latestRequests();
		return res(ctx.status(status), ctx.json({ tag_name: 'v1.1.0' }));
	}),
];

describe('useAppVersion', () => {
	beforeEach(() => {
		versionRequests.mockClear();
		latestRequests.mockClear();
	});

	it('returns both versions', async () => {
		server.use(...versionHandlers(200));
		const { result } = renderHook(() => useAppVersion(), {
			wrapper: AllTheProviders,
		});

		await waitFor(() =>
			expect(result.current).toStrictEqual({
				currentVersion: 'v1.0.0',
				latestVersion: 'v1.1.0',
				isCurrentVersionError: false,
				isLatestVersionError: false,
			}),
		);
	});

	it('flags a failed current version and leaves both versions empty', async () => {
		server.use(...versionHandlers(400));
		const { result } = renderHook(() => useAppVersion(), {
			wrapper: AllTheProviders,
		});

		await waitFor(() => expect(result.current.isCurrentVersionError).toBe(true));
		await waitFor(() => expect(latestRequests).toHaveBeenCalled());
		expect(result.current.currentVersion).toBe('');
		expect(result.current.latestVersion).toBe('');
		// getLatestVersion resolves with an error payload instead of throwing.
		expect(result.current.isLatestVersionError).toBe(false);
	});

	it('requests each endpoint once for layout, side nav and version page', async () => {
		server.use(...versionHandlers(200));
		const { findByDisplayValue } = render(
			<HelmetProvider>
				<CmdKProvider>
					<AppLayout>
						<Version />
					</AppLayout>
				</CmdKProvider>
			</HelmetProvider>,
		);

		await expect(findByDisplayValue('v1.0.0')).resolves.toBeInTheDocument();
		await expect(findByDisplayValue('v1.1.0')).resolves.toBeInTheDocument();
		expect(versionRequests).toHaveBeenCalledTimes(1);
		expect(latestRequests).toHaveBeenCalledTimes(1);
	});
});
