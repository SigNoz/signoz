import { defaultTo } from 'lodash-es';
import { ILog, ILogBody } from 'types/api/logs/log';

export function FlatLogData<T extends object>(
	logData: T,
): Record<string, string> {
	const log = logData as Record<string, never>;
	const flattenLogObject: Record<string, string> = {};

	Object.keys(log).forEach((key: string): void => {
		if (typeof log[key] !== 'object') {
			flattenLogObject[key] = log[key];
		} else {
			Object.keys(defaultTo(log[key], {})).forEach((childKey) => {
				flattenLogObject[childKey] = log[key][childKey];
			});
		}
	});
	return flattenLogObject;
}

function getBodyFieldValue(body: ILogBody, key: string): unknown {
	return key.split('.').reduce<unknown>((acc, segment) => {
		if (acc && typeof acc === 'object' && !Array.isArray(acc)) {
			return (acc as Record<string, unknown>)[segment];
		}
		return undefined;
	}, body);
}

// Resolve one field for a log list format. A JSON body is checked first (use_json_body
// only), splitting the key on `.`; otherwise fall back to FlatLogData
// (attributes/resources/scope/top-level).
export function getLogFieldValue(
	log: Pick<ILog, 'body'>,
	fieldName: string,
	isBodyJsonEnabled: boolean,
): unknown {
	if (isBodyJsonEnabled && log.body && typeof log.body === 'object') {
		const bodyValue = getBodyFieldValue(log.body, fieldName);
		if (bodyValue !== undefined) {
			return bodyValue;
		}
	}
	return FlatLogData(log)[fieldName];
}
