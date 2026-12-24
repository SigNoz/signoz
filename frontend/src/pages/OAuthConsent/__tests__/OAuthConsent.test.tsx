import {
	AuthtypesAuthClientTypeDTO,
	type GetAuthRequest200,
} from 'api/generated/services/sigNoz.schemas';
import ROUTES from 'constants/routes';
import { rest, server } from 'mocks-server/server';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import OAuthConsent from '../OAuthConsent';
import * as utils from '../utils';

const AUTH_REQUEST_ID = '019b5a10-7c1e-7f3a-9a53-0d6a4f1f2c11';
const AUTH_REQUEST_URL = '*/api/v1/auth_requests/:id';
const APPROVED_URL = 'https://client.example.com/callback?code=abc&state=xyz';
const DENIED_URL =
	'https://client.example.com/callback?error=access_denied&state=xyz';

const authRequest = (consentRequired: boolean): GetAuthRequest200 => ({
	status: 'success',
	data: {
		id: AUTH_REQUEST_ID,
		expiresAt: '2099-01-01T00:00:00Z',
		authClient: {
			displayName: 'Test Client',
			type: AuthtypesAuthClientTypeDTO.custom,
			consentRequired,
		},
	},
});

const errorBody = (code: string): object => ({
	status: 'error',
	error: { code, message: code },
});

const mockAuthRequest = (consentRequired = true): void => {
	server.use(
		rest.get(AUTH_REQUEST_URL, (_req, res, ctx) =>
			res(ctx.status(200), ctx.json(authRequest(consentRequired))),
		),
	);
};

const renderPage = (search = `?req=${AUTH_REQUEST_ID}`): void => {
	render(<OAuthConsent />, undefined, {
		initialRoute: `${ROUTES.OAUTH_CONSENT}${search}`,
	});
};

describe('OAuthConsent', () => {
	let redirectSpy: jest.SpyInstance;
	const approvedIds: unknown[] = [];

	beforeEach(() => {
		approvedIds.length = 0;
		redirectSpy = jest
			.spyOn(utils, 'redirectToAuthClient')
			.mockImplementation(() => undefined);
		server.use(
			rest.post(`${AUTH_REQUEST_URL}/codes`, (req, res, ctx) => {
				approvedIds.push(req.params.id);
				return res(
					ctx.status(201),
					ctx.json({ status: 'success', data: { redirectURL: APPROVED_URL } }),
				);
			}),
			rest.delete(AUTH_REQUEST_URL, (_req, res, ctx) =>
				res(
					ctx.status(200),
					ctx.json({ status: 'success', data: { redirectURL: DENIED_URL } }),
				),
			),
		);
	});

	afterEach(() => {
		redirectSpy.mockRestore();
	});

	it('names the client, who added it and the signed-in user', async () => {
		mockAuthRequest();
		renderPage();

		await expect(
			screen.findByTestId('oauth-consent-prompt'),
		).resolves.toHaveTextContent(
			'Test Client wants to access your SigNoz account',
		);
		expect(screen.getByTestId('oauth-consent-email')).toHaveTextContent(
			'does-not-matter@signoz.io',
		);
		expect(screen.getByTestId('oauth-consent-provider')).toHaveTextContent(
			'An admin of your organization',
		);
	});

	it('sends the user back with a code on Allow', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		mockAuthRequest();
		renderPage();

		await user.click(await screen.findByTestId('oauth-consent-approve'));

		await waitFor(() => expect(redirectSpy).toHaveBeenCalledWith(APPROVED_URL));
		expect(approvedIds).toStrictEqual([AUTH_REQUEST_ID]);
	});

	it('sends the user back with access_denied on Deny', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		mockAuthRequest();
		renderPage();

		await user.click(await screen.findByTestId('oauth-consent-deny'));

		await waitFor(() => expect(redirectSpy).toHaveBeenCalledWith(DENIED_URL));
		expect(approvedIds).toStrictEqual([]);
	});

	it('approves once without asking when the client needs no consent', async () => {
		mockAuthRequest(false);
		renderPage();

		await waitFor(() => expect(redirectSpy).toHaveBeenCalledWith(APPROVED_URL));
		expect(approvedIds).toStrictEqual([AUTH_REQUEST_ID]);
		expect(screen.queryByTestId('oauth-consent-prompt')).not.toBeInTheDocument();
	});

	it('says the request is no longer valid when it does not exist', async () => {
		server.use(
			rest.get(AUTH_REQUEST_URL, (_req, res, ctx) =>
				res(ctx.status(404), ctx.json(errorBody('auth_request_not_found'))),
			),
		);
		renderPage();

		await expect(
			screen.findByTestId('oauth-consent-invalid'),
		).resolves.toHaveTextContent('This request is no longer valid');
	});

	it('says the request is no longer valid when the URL has none', async () => {
		renderPage('');

		await expect(
			screen.findByTestId('oauth-consent-invalid'),
		).resolves.toHaveTextContent('This request is no longer valid');
	});

	it('says the request is no longer valid when it expires before the answer', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		mockAuthRequest();
		server.use(
			rest.post(`${AUTH_REQUEST_URL}/codes`, (_req, res, ctx) =>
				res(ctx.status(404), ctx.json(errorBody('auth_request_not_found'))),
			),
		);
		renderPage();

		await user.click(await screen.findByTestId('oauth-consent-approve'));

		await expect(
			screen.findByTestId('oauth-consent-invalid'),
		).resolves.toHaveTextContent('This request is no longer valid');
		expect(redirectSpy).not.toHaveBeenCalled();
	});

	it('shows the error and lets the user answer again when the answer fails', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		mockAuthRequest();
		server.use(
			rest.post(`${AUTH_REQUEST_URL}/codes`, (_req, res, ctx) =>
				res.once(ctx.status(500), ctx.json(errorBody('internal'))),
			),
		);
		renderPage();

		await user.click(await screen.findByTestId('oauth-consent-approve'));
		await expect(screen.findByTestId('auth-error')).resolves.toHaveTextContent(
			'internal',
		);

		await user.click(screen.getByTestId('oauth-consent-approve'));
		await waitFor(() => expect(redirectSpy).toHaveBeenCalledWith(APPROVED_URL));
	});

	it('loads the request again on Try again', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		mockAuthRequest();
		server.use(
			rest.get(AUTH_REQUEST_URL, (_req, res, ctx) =>
				res.once(ctx.status(500), ctx.json(errorBody('internal'))),
			),
		);
		renderPage();

		await user.click(await screen.findByTestId('oauth-consent-retry'));

		await expect(
			screen.findByTestId('oauth-consent-prompt'),
		).resolves.toBeInTheDocument();
	});
});
