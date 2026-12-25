import { StatusCodes } from 'http-status-codes';
import APIError from 'types/api/error';
import { getHttpStatusCode } from 'utils/errorUtils';

import type { ConsentStatus } from './types';

/** An unknown, used or expired auth request answers 404; a malformed ID answers 400. */
export function isInvalidAuthRequestError(error: unknown): boolean {
	const statusCode = getHttpStatusCode(error);

	return (
		statusCode === StatusCodes.NOT_FOUND || statusCode === StatusCodes.BAD_REQUEST
	);
}

/** Without an ID there is no request to send, so no backend error to show. */
export const MISSING_AUTH_REQUEST_ERROR = new APIError({
	httpStatusCode: StatusCodes.BAD_REQUEST,
	error: {
		code: 'invalid_input',
		message: 'req is required',
		url: '',
		errors: [],
	},
});

interface ConsentStatusArgs {
	authRequestId: string;
	consentRequired: boolean | undefined;
	loadError: unknown;
	decisionError: unknown;
}

export function getConsentStatus({
	authRequestId,
	consentRequired,
	loadError,
	decisionError,
}: ConsentStatusArgs): ConsentStatus {
	if (
		!authRequestId ||
		isInvalidAuthRequestError(loadError) ||
		isInvalidAuthRequestError(decisionError)
	) {
		return 'invalid';
	}

	if (loadError) {
		return 'failed';
	}

	if (consentRequired === undefined) {
		return 'loading';
	}

	if (!consentRequired && !decisionError) {
		return 'redirecting';
	}

	return 'prompt';
}

/** Replaces the history entry: an auth request works once, so Back must not return to it. */
export function redirectToAuthClient(redirectURL: string): void {
	window.location.replace(redirectURL);
}
