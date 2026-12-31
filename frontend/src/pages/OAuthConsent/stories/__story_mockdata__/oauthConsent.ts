/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import {
	AuthtypesAuthClientTypeDTO,
	type GetAuthRequest200,
} from 'api/generated/services/sigNoz.schemas';

export const AUTH_REQUEST_ID = '019b5a10-7c1e-7f3a-9a53-0d6a4f1f2c11';

const AUTH_CLIENT_ID = 'acme.signozauthclient.com';

export const AUTH_CLIENT_TYPES = ['managed', 'custom'] as const;

export type AuthClientType = (typeof AUTH_CLIENT_TYPES)[number];

const DISPLAY_NAMES: Record<AuthClientType, string> = {
	managed: 'SigNoz MCP Server',
	custom: 'Acme Incident Response Assistant (staging)',
};

export const authRequestResponse = (
	type: AuthClientType,
	consentRequired: boolean,
): GetAuthRequest200 => ({
	status: 'success',
	data: {
		id: AUTH_REQUEST_ID,
		expiresAt: '2099-01-01T00:00:00Z',
		redirectURI: 'https://client.example.com/callback',
		authClient: {
			clientId: AUTH_CLIENT_ID,
			displayName: DISPLAY_NAMES[type],
			type: AuthtypesAuthClientTypeDTO[type],
			consentRequired,
		},
	},
});
