import { GetHosts200 } from 'api/generated/services/sigNoz.schemas';
import { DeploymentHostUpdatePermission } from 'lib/authz/hooks/useAuthZ/permissions/deployment-host.permissions';
import { denyPermissions } from 'lib/authz/utils/authz-test-utils';
import { rest, server } from 'mocks-server/server';
import {
	fireEvent,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import CustomDomainSettings from '../CustomDomainSettings';

jest.mock('lib/authz/hooks/useAuthZ/useAuthZ');

jest.mock('components/LaunchChatSupport/LaunchChatSupport', () => ({
	__esModule: true,
	default: ({ buttonText }: { buttonText?: string }): JSX.Element => (
		<button type="button">{buttonText ?? 'Facing issues?'}</button>
	),
}));

const mockToastInfo = jest.fn();
jest.mock('@signozhq/ui/toast', () => ({
	...jest.requireActual('@signozhq/ui/toast'),
	toast: {
		info: (...args: unknown[]): unknown => mockToastInfo(...args),
		dismiss: jest.fn(),
	},
}));

const ZEUS_HOSTS_ENDPOINT = '*/api/v2/zeus/hosts';

const mockHostsResponse: GetHosts200 = {
	status: 'success',
	data: {
		name: 'accepted-starfish',
		state: 'HEALTHY',
		tier: 'PREMIUM',
		hosts: [
			{
				name: 'accepted-starfish',
				is_default: true,
				url: 'https://accepted-starfish.test.cloud',
			},
			{
				name: 'custom-host',
				is_default: false,
				url: 'https://custom-host.test.cloud',
			},
		],
	},
};

describe('CustomDomainSettings', () => {
	beforeEach(() => {
		denyPermissions();
		server.use(
			rest.get(ZEUS_HOSTS_ENDPOINT, (_, res, ctx) =>
				res(ctx.status(200), ctx.json(mockHostsResponse)),
			),
		);
	});

	afterEach(() => {
		server.resetHandlers();
		mockToastInfo.mockClear();
	});

	it('renders active host URL in the trigger button', async () => {
		render(<CustomDomainSettings />);

		// The active host is the non-default one (custom-host)
		await screen.findByText(/custom-host\.test\.cloud/i);
	});

	it('disables the edit button without deployment-host update', async () => {
		denyPermissions(DeploymentHostUpdatePermission);
		render(<CustomDomainSettings />);

		await screen.findByText(/custom-host\.test\.cloud/i);

		const editButton = screen.getByTestId('custom-domain-edit-button');
		expect(editButton).toHaveAttribute('aria-disabled', 'true');
		expect(editButton).toHaveAttribute(
			'data-denied-permissions',
			DeploymentHostUpdatePermission,
		);
	});

	it('opens edit modal when clicking the edit button', async () => {
		render(<CustomDomainSettings />);

		await screen.findByText(/custom-host\.test\.cloud/i);

		fireEvent.click(screen.getByRole('button', { name: /edit workspace link/i }));

		expect(
			screen.getByRole('dialog', { name: /edit workspace link/i }),
		).toBeInTheDocument();
		// DNS suffix is the part of the default host URL after the name prefix
		expect(screen.getByText('test.cloud')).toBeInTheDocument();
	});

	it('submits PUT to /zeus/hosts with the entered subdomain as the payload', async () => {
		let capturedBody: Record<string, unknown> = {};

		server.use(
			rest.put(ZEUS_HOSTS_ENDPOINT, async (req, res, ctx) => {
				capturedBody = await req.json<Record<string, unknown>>();
				return res(ctx.status(200), ctx.json({}));
			}),
		);

		render(<CustomDomainSettings />);

		await screen.findByText(/custom-host\.test\.cloud/i);
		fireEvent.click(screen.getByRole('button', { name: /edit workspace link/i }));

		const input = screen.getByRole('textbox');
		fireEvent.change(input, { target: { value: 'myteam' } });
		fireEvent.click(screen.getByRole('button', { name: /apply changes/i }));

		await waitFor(() => {
			expect(capturedBody).toStrictEqual({ name: 'myteam' });
		});
	});

	it('shows contact support option when domain update returns 409', async () => {
		server.use(
			rest.put(ZEUS_HOSTS_ENDPOINT, (_, res, ctx) =>
				res(
					ctx.status(409),
					ctx.json({ error: { message: 'Already updated today' } }),
				),
			),
		);

		render(<CustomDomainSettings />);

		await screen.findByText(/custom-host\.test\.cloud/i);
		fireEvent.click(screen.getByRole('button', { name: /edit workspace link/i }));

		const input = screen.getByRole('textbox');
		fireEvent.change(input, { target: { value: 'myteam' } });
		fireEvent.click(screen.getByRole('button', { name: /apply changes/i }));

		await expect(
			screen.findByRole('button', { name: /contact support/i }),
		).resolves.toBeInTheDocument();
	});

	it('shows validation error when subdomain is less than 3 characters', async () => {
		render(<CustomDomainSettings />);

		await screen.findByText(/custom-host\.test\.cloud/i);
		fireEvent.click(screen.getByRole('button', { name: /edit workspace link/i }));

		const input = screen.getByRole('textbox');
		fireEvent.change(input, { target: { value: 'ab' } });
		fireEvent.click(screen.getByRole('button', { name: /apply changes/i }));

		expect(
			screen.getByText(/minimum 3 characters required/i),
		).toBeInTheDocument();
	});

	it('shows all workspace URLs as links in the dropdown', async () => {
		const user = userEvent.setup();
		render(<CustomDomainSettings />);

		await screen.findByText(/custom-host\.test\.cloud/i);

		// Open the URL dropdown
		await user.click(
			screen.getByRole('button', { name: /custom-host\.test\.cloud/i }),
		);

		// Both host URLs should appear as links in the dropdown
		const links = await screen.findAllByRole('menuitem');
		const hostLinks = links.filter(
			(link) =>
				link.getAttribute('href')?.includes('test.cloud') &&
				link.getAttribute('target') === '_blank',
		);
		expect(hostLinks).toHaveLength(2);

		// Verify the URLs
		const hrefs = hostLinks.map((link) => link.getAttribute('href'));
		expect(hrefs).toContain('https://accepted-starfish.test.cloud');
		expect(hrefs).toContain('https://custom-host.test.cloud');
	});

	it('calls toast.info with new URL after successful domain update', async () => {
		server.use(
			rest.put(ZEUS_HOSTS_ENDPOINT, (_, res, ctx) =>
				res(ctx.status(200), ctx.json({})),
			),
		);

		render(<CustomDomainSettings />);

		await screen.findByText(/custom-host\.test\.cloud/i);
		fireEvent.click(screen.getByRole('button', { name: /edit workspace link/i }));

		const input = screen.getByRole('textbox');
		fireEvent.change(input, { target: { value: 'myteam' } });
		fireEvent.click(screen.getByRole('button', { name: /apply changes/i }));

		// Verify toast.info was called
		await waitFor(() => {
			expect(mockToastInfo).toHaveBeenCalledTimes(1);
		});

		// Render the toast element to verify its content
		const toastElement = mockToastInfo.mock.calls[0][0] as JSX.Element;
		const { container } = render(toastElement);
		expect(container).toHaveTextContent(/myteam\.test\.cloud/i);
		const options = mockToastInfo.mock.calls[0][1] as {
			action: { label: string; onClick: () => void };
		};
		expect(options).toStrictEqual(
			expect.objectContaining({
				id: 'domain-update:https://myteam.test.cloud',
				description: 'This may take a few minutes.',
				timeout: 5000,
				position: 'bottom-right',
			}),
		);

		const openSpy = jest.spyOn(window, 'open').mockImplementation(() => null);
		expect(options.action.label).toBe('Visit new URL');
		options.action.onClick();
		expect(openSpy).toHaveBeenCalledWith(
			'https://myteam.test.cloud',
			'_blank',
			'noopener,noreferrer',
		);
		openSpy.mockRestore();
	});

	describe('Workspace Name rendering', () => {
		it('renders org displayName when available from appContext', async () => {
			render(<CustomDomainSettings />, undefined, {
				appContextOverrides: {
					org: [{ id: 'xyz', displayName: 'My Org Name', createdAt: 0 }],
				},
			});

			await expect(screen.findByText('My Org Name')).resolves.toBeInTheDocument();
		});

		it('falls back to customDomainSubdomain when org displayName is missing', async () => {
			render(<CustomDomainSettings />, undefined, {
				appContextOverrides: { org: [] },
			});

			await expect(screen.findByText('custom-host')).resolves.toBeInTheDocument();
		});

		it('falls back to activeHost.name when neither org name nor custom domain exists', async () => {
			const onlyDefaultHostResponse = {
				...mockHostsResponse,
				data: {
					...mockHostsResponse.data,
					hosts: mockHostsResponse.data.hosts
						? [mockHostsResponse.data.hosts[0]]
						: [],
				},
			};

			server.use(
				rest.get(ZEUS_HOSTS_ENDPOINT, (_, res, ctx) =>
					res(ctx.status(200), ctx.json(onlyDefaultHostResponse)),
				),
			);

			render(<CustomDomainSettings />, undefined, {
				appContextOverrides: { org: [] },
			});

			// 'accepted-starfish' is the default host's name
			await expect(
				screen.findByText('accepted-starfish'),
			).resolves.toBeInTheDocument();
		});

		it('does not render the card name row if workspaceName is totally falsy', async () => {
			const emptyHostsResponse = {
				...mockHostsResponse,
				data: {
					...mockHostsResponse.data,
					hosts: [],
				},
			};

			server.use(
				rest.get(ZEUS_HOSTS_ENDPOINT, (_, res, ctx) =>
					res(ctx.status(200), ctx.json(emptyHostsResponse)),
				),
			);

			render(<CustomDomainSettings />, undefined, {
				appContextOverrides: { org: [] },
			});

			await screen.findByRole('button', { name: /edit workspace link/i });

			expect(
				screen.queryByTestId('custom-domain-card-name-row'),
			).not.toBeInTheDocument();
		});
	});
});
