// Both legacy camelCase and snake_case names are listed because the API has
// shipped both, along with the OpenTelemetry attribute names.
export const HTTP_STATUS_CODE_FIELD_NAMES = new Set([
	'responseStatusCode',
	'response_status_code',
	'http.status_code',
	'http.response.status_code',
]);
