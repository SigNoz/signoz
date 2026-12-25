import type { AuthtypesPostableAuthDomainDTO } from 'api/generated/services/sigNoz.schemas';
import { FeatureKeys } from 'constants/features';
import { rest, server } from 'mocks-server/server';
import { render, screen, userEvent, waitFor } from 'tests/test-utils';

import CreateEdit from '../CreateEdit/CreateEdit';
import { captureUpdatePayload } from './createEditTestUtils';
import {
	AUTH_DOMAINS_CREATE_ENDPOINT,
	mockGoogleAuthWithWorkspaceGroups,
	mockOidcAuthDomain,
	mockSamlWithAttributeMapping,
	mockUpdateSuccessResponse,
} from './mocks';

/** A field repeats its error in a live region; this is the visible one. */
const FIELD_ERROR = { selector: '[data-slot="field-row-text"]' };

jest.mock('@signozhq/ui/button', () =>
	jest.requireActual('./createEditTestUtils').buttonModuleMock(),
);

type User = ReturnType<typeof userEvent.setup>;

function captureCreatePayloads(): AuthtypesPostableAuthDomainDTO[] {
	const payloads: AuthtypesPostableAuthDomainDTO[] = [];
	server.use(
		rest.post(AUTH_DOMAINS_CREATE_ENDPOINT, async (req, res, ctx) => {
			payloads.push(await req.json());
			return res(ctx.status(200), ctx.json(mockUpdateSuccessResponse));
		}),
	);
	return payloads;
}

async function openProvider(
	user: User,
	provider: 'google' | 'saml' | 'oidc',
): Promise<void> {
	render(<CreateEdit isCreate onClose={jest.fn()} />, undefined, {
		appContextOverrides: {
			featureFlags: [
				{
					name: FeatureKeys.SSO,
					active: true,
					usage: 0,
					usage_limit: -1,
					route: '',
				},
			],
		},
	});
	await user.click(screen.getByTestId(`authn-provider-configure-${provider}`));
	await screen.findByTestId('auth-domain-save');
}

const save = (user: User): Promise<void> =>
	user.click(screen.getByTestId('auth-domain-save'));

const type = (user: User, label: RegExp, value: string): Promise<void> =>
	user.type(screen.getByLabelText(label), value);

describe('CreateEdit: create payload per provider', () => {
	afterEach(() => server.resetHandlers());

	it('sends only the Google fields the user filled', async () => {
		const user = userEvent.setup();
		const payloads = captureCreatePayloads();
		await openProvider(user, 'google');

		await type(user, /^domain/i, 'acme.example');
		await type(user, /client id/i, 'google-client');
		await type(user, /client secret/i, 'PLACEHOLDER');
		await user.click(
			screen.getByRole('checkbox', { name: /skip email verification/i }),
		);
		await save(user);

		await waitFor(() => expect(payloads).toHaveLength(1));
		expect(payloads[0]).toStrictEqual({
			name: 'acme.example',
			enabled: true,
			config: {
				kind: 'google',
				spec: {
					clientId: 'google-client',
					clientSecret: 'PLACEHOLDER',
					insecureSkipEmailVerified: true,
					domainToAdminEmail: {},
				},
			},
		});
	});

	it('sends the Google workspace groups the user added', async () => {
		const user = userEvent.setup();
		const payloads = captureCreatePayloads();
		await openProvider(user, 'google');

		await type(user, /^domain/i, 'acme.example');
		await type(user, /client id/i, 'google-client');
		await type(user, /client secret/i, 'PLACEHOLDER');
		await user.click(screen.getByTestId('google-auth-workspace-groups-header'));
		await user.click(
			await screen.findByRole('checkbox', { name: /fetch groups/i }),
		);
		await user.type(
			await screen.findByLabelText(/service account json/i),
			'service-account',
		);
		await user.click(screen.getByText('Add Domain Mapping'));
		await user.type(
			screen.getByPlaceholderText('Domain (e.g., example.com or *)'),
			'*',
		);
		await user.type(
			screen.getByPlaceholderText('Admin Email'),
			'admin@acme.example',
		);
		await save(user);

		await waitFor(() => expect(payloads).toHaveLength(1));
		expect(payloads[0].config).toStrictEqual({
			kind: 'google',
			spec: {
				clientId: 'google-client',
				clientSecret: 'PLACEHOLDER',
				fetchGroups: true,
				serviceAccountJson: 'service-account',
				domainToAdminEmail: { '*': 'admin@acme.example' },
			},
		});
	});

	it('omits an attribute mapping that was opened and left empty for SAML', async () => {
		const user = userEvent.setup();
		const payloads = captureCreatePayloads();
		await openProvider(user, 'saml');

		await type(user, /^domain/i, 'acme.example');
		await type(user, /saml acs url/i, 'https://idp.acme.example/sso');
		await type(user, /saml entity id/i, 'urn:acme:idp');
		await type(user, /x\.509 certificate/i, 'PLACEHOLDER');
		await user.click(
			screen.getByRole('checkbox', { name: /skip signing authn requests/i }),
		);
		await user.click(screen.getByText(/attribute mapping \(advanced\)/i));
		await screen.findByLabelText(/email attribute/i);
		await save(user);

		await waitFor(() => expect(payloads).toHaveLength(1));
		expect(payloads[0]).toStrictEqual({
			name: 'acme.example',
			enabled: true,
			config: {
				kind: 'saml',
				spec: {
					location: 'https://idp.acme.example/sso',
					entityId: 'urn:acme:idp',
					certificate: 'PLACEHOLDER',
					insecureSkipAuthNRequestsSigned: true,
				},
			},
		});
	});

	it('sends the OIDC fields, the filled claims and the group mappings', async () => {
		const user = userEvent.setup();
		const payloads = captureCreatePayloads();
		await openProvider(user, 'oidc');

		await type(user, /^domain/i, 'acme.example');
		await type(user, /issuer url/i, 'https://oidc.acme.example');
		await type(user, /client id/i, 'oidc-client');
		await type(user, /client secret/i, 'PLACEHOLDER');
		await user.click(screen.getByRole('checkbox', { name: /get user info/i }));
		await user.click(screen.getByText(/claim mapping \(advanced\)/i));
		await user.type(await screen.findByLabelText(/groups claim/i), 'teams');
		await user.click(screen.getByTestId('role-mapping-header'));
		await user.click(await screen.findByTestId('role-mapping-add'));
		await user.type(screen.getByPlaceholderText('IDP Group Name'), 'admins');
		await save(user);

		await waitFor(() => expect(payloads).toHaveLength(1));
		expect(payloads[0]).toStrictEqual({
			name: 'acme.example',
			enabled: true,
			config: {
				kind: 'oidc',
				spec: {
					issuer: 'https://oidc.acme.example',
					clientId: 'oidc-client',
					clientSecret: 'PLACEHOLDER',
					getUserInfo: true,
					claimMapping: { groups: 'teams' },
				},
			},
			roleMapping: {
				defaultRole: 'signoz-viewer',
				groupMappings: { admins: 'signoz-viewer' },
			},
		});
	});

	it('sends an attribute the user cleared as an empty string', async () => {
		const user = userEvent.setup();
		const payload = captureUpdatePayload();
		render(
			<CreateEdit
				isCreate={false}
				record={mockSamlWithAttributeMapping}
				onClose={jest.fn()}
			/>,
		);

		await user.click(screen.getByText(/attribute mapping \(advanced\)/i));
		await user.clear(await screen.findByLabelText(/name attribute/i));
		await save(user);

		await waitFor(() => expect(payload.get()).not.toBeNull());
		expect(payload.get()?.config).toMatchObject({
			spec: {
				attributeMapping: { name: '', groups: 'member_of', role: 'signoz_role' },
			},
		});
	});
});

describe('CreateEdit: validation', () => {
	afterEach(() => server.resetHandlers());

	it.each([
		[
			'google' as const,
			['Domain is required', 'Client ID is required', 'Client Secret is required'],
		],
		[
			'saml' as const,
			[
				'Domain is required',
				'SAML ACS URL is required',
				'SAML Entity ID is required',
				'SAML Certificate is required',
			],
		],
		[
			'oidc' as const,
			[
				'Domain is required',
				'Issuer URL is required',
				'Client ID is required',
				'Client Secret is required',
			],
		],
	])(
		'blocks an empty %s form and names each field',
		async (provider, messages) => {
			const user = userEvent.setup();
			const payloads = captureCreatePayloads();
			await openProvider(user, provider);

			await save(user);

			await screen.findByText(messages[0], FIELD_ERROR);
			messages.forEach((message) =>
				expect(screen.getByText(message, FIELD_ERROR)).toBeInTheDocument(),
			);
			expect(payloads).toHaveLength(0);
		},
	);

	it('shows the error of a field as it changes, and of no other field', async () => {
		const user = userEvent.setup();
		await openProvider(user, 'google');

		await type(user, /client id/i, ' ');
		await expect(
			screen.findByText('Client ID is required', FIELD_ERROR),
		).resolves.toBeInTheDocument();
		expect(screen.queryByText('Domain is required')).not.toBeInTheDocument();

		await type(user, /client id/i, 'a');
		await waitFor(() =>
			expect(screen.queryByText('Client ID is required')).not.toBeInTheDocument(),
		);
	});

	it('validates the domain mappings, also after the section is closed', async () => {
		const user = userEvent.setup();
		const payload = captureUpdatePayload();
		render(
			<CreateEdit
				isCreate={false}
				record={mockGoogleAuthWithWorkspaceGroups}
				onClose={jest.fn()}
			/>,
		);

		await user.click(screen.getByTestId('google-auth-workspace-groups-header'));
		await user.click(await screen.findByText('Add Domain Mapping'));
		await save(user);
		await screen.findByText('Domain is required');
		expect(screen.getByText('Admin email is required')).toBeInTheDocument();

		await user.type(screen.getAllByPlaceholderText('Admin Email')[1], 'nobody');
		await screen.findByText('Please enter a valid email');

		await user.click(screen.getByTestId('google-auth-workspace-groups-header'));
		await save(user);
		await user.click(screen.getByTestId('google-auth-workspace-groups-header'));
		expect(screen.getByText('Please enter a valid email')).toBeInTheDocument();
		expect(payload.get()).toBeNull();
	});

	it('requires a group name for a group mapping', async () => {
		const user = userEvent.setup();
		const payload = captureUpdatePayload();
		render(
			<CreateEdit
				isCreate={false}
				record={mockOidcAuthDomain}
				onClose={jest.fn()}
			/>,
		);

		await user.click(screen.getByTestId('role-mapping-header'));
		await user.click(await screen.findByTestId('role-mapping-add'));
		await save(user);

		await expect(
			screen.findByText('Group name is required'),
		).resolves.toBeInTheDocument();
		expect(payload.get()).toBeNull();
	});

	it('does not validate a section that was never opened', async () => {
		const user = userEvent.setup();
		const payload = captureUpdatePayload();
		const { config } = mockGoogleAuthWithWorkspaceGroups;
		if (config?.kind !== 'google') {
			throw new Error('expected a Google domain');
		}
		render(
			<CreateEdit
				isCreate={false}
				record={{
					...mockGoogleAuthWithWorkspaceGroups,
					config: {
						...config,
						spec: { ...config.spec, domainToAdminEmail: { '*': 'not-an-email' } },
					},
				}}
				onClose={jest.fn()}
			/>,
		);

		await save(user);

		await waitFor(() => expect(payload.get()).not.toBeNull());
		expect(payload.get()?.config).toMatchObject({
			spec: { domainToAdminEmail: { '*': 'not-an-email' } },
		});
	});

	it('forgets the typed values when the user goes back', async () => {
		const user = userEvent.setup();
		await openProvider(user, 'google');
		await type(user, /client id/i, 'google-client');

		await user.click(screen.getByTestId('auth-domain-back'));
		await user.click(
			await screen.findByTestId('authn-provider-configure-google'),
		);

		await expect(screen.findByLabelText(/client id/i)).resolves.toHaveValue('');
	});
});
