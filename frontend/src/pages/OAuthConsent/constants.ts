import { StatusCodes } from 'http-status-codes';
import APIError from 'types/api/error';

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
