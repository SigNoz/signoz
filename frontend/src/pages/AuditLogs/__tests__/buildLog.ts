import { ILog } from 'types/api/logs/log';

export function buildLog(overrides: Partial<ILog> = {}): ILog {
	return {
		id: 'log-1',
		timestamp: '2024-01-01T10:00:00.000Z',
		date: '2024-01-01T10:00:00.000Z',
		body: 'a log body',
		severityText: 'INFO',
		severityNumber: 9,
		severity_text: 'INFO',
		severity_number: 9,
		traceFlags: 0,
		traceId: '',
		spanID: '',
		attributesString: {},
		attributesInt: {},
		attributesFloat: {},
		attributes_string: {},
		resources_string: {},
		scope_string: {},
		...overrides,
	};
}
