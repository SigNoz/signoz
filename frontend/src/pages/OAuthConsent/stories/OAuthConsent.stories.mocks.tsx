/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import ROUTES from 'constants/routes';
import { StatusCodes } from 'http-status-codes';
import {
	type MockedResponse,
	type ResponseComposition,
	rest,
	type RestContext,
} from 'msw';

import { choiceControl, toggleControl } from '@/storybook/controls/controls';
import { defineStoryMocks } from '@/storybook/controls/defineStoryMocks';

import {
	AUTH_CLIENT_TYPES,
	AUTH_REQUEST_ID,
	type AuthClientType,
	authRequestResponse,
} from './__story_mockdata__/oauthConsent';

const CLIENT = 'OAuth consent · client';
const REQUEST = 'OAuth consent · request';

const REQUESTS = ['valid', 'expired', 'missing'] as const;
type AuthRequestState = (typeof REQUESTS)[number];

const ANSWERS = ['pending', 'failed', 'expired'] as const;
type AnswerState = (typeof ANSWERS)[number];

const AUTH_REQUEST_URL = 'http://localhost/api/v1/auth_requests/:id';

const notFound = (
	res: ResponseComposition,
	ctx: RestContext,
): MockedResponse | Promise<MockedResponse> =>
	res(
		ctx.status(StatusCodes.NOT_FOUND),
		ctx.json({
			status: 'error',
			error: {
				code: 'auth_request_not_found',
				message: `auth request ${AUTH_REQUEST_ID} does not exist`,
			},
		}),
	);

const answerResponse = (
	answer: AnswerState,
	res: ResponseComposition,
	ctx: RestContext,
): MockedResponse | Promise<MockedResponse> => {
	if (answer === 'expired') {
		return notFound(res, ctx);
	}

	if (answer === 'failed') {
		return res(
			ctx.status(StatusCodes.INTERNAL_SERVER_ERROR),
			ctx.json({
				status: 'error',
				error: { code: 'internal', message: 'an unexpected error occurred' },
			}),
		);
	}

	return res(ctx.delay('infinite'));
};

export const oauthConsentMocks = defineStoryMocks({
	controls: {
		client: choiceControl<AuthClientType>('Client type', {
			group: CLIENT,
			options: AUTH_CLIENT_TYPES,
			value: 'managed',
		}),
		consentRequired: toggleControl('Consent required', {
			group: CLIENT,
			description: 'Off approves the request without asking.',
			value: true,
		}),
		request: choiceControl<AuthRequestState>('Auth request', {
			group: REQUEST,
			description: 'Missing opens the page without a request ID in the URL.',
			options: REQUESTS,
			value: 'valid',
		}),
		answer: choiceControl<AnswerState>('Answer', {
			group: REQUEST,
			description:
				'What Allow and Deny get back. A success leaves for the client, so it is held pending.',
			options: ANSWERS,
			value: 'pending',
		}),
	},
	handlers: (values, response) => [
		values.request === 'expired'
			? rest.get(AUTH_REQUEST_URL, (_req, res, ctx) => notFound(res, ctx))
			: rest.get(
					AUTH_REQUEST_URL,
					response.json(() =>
						authRequestResponse(values.client, values.consentRequired),
					),
				),
		rest.post(`${AUTH_REQUEST_URL}/codes`, (_req, res, ctx) =>
			answerResponse(values.answer, res, ctx),
		),
		rest.delete(AUTH_REQUEST_URL, (_req, res, ctx) =>
			answerResponse(values.answer, res, ctx),
		),
	],
	config: (values) => ({
		route:
			values.request === 'missing'
				? ROUTES.OAUTH_CONSENT
				: `${ROUTES.OAUTH_CONSENT}?req=${AUTH_REQUEST_ID}`,
	}),
});
