import type { NotificationStatus } from 'api/notificationTemplates/types';

const CHANNEL_TYPES = [
	'slack',
	'pagerduty',
	'webhook',
	'email',
	'msteams',
	'telegram',
	'opsgenie',
];

export const channelTypeFor = (name: string): string =>
	CHANNEL_TYPES.find((type) => name.toLowerCase().includes(type)) ?? 'slack';

const SAMPLE_LABEL_VALUES: Record<string, string[]> = {
	'service.name': ['checkout', 'payments', 'search'],
	'host.name': ['ip-10-0-1-12', 'ip-10-0-1-37', 'ip-10-0-2-4'],
	'k8s.namespace.name': ['prod', 'prod', 'staging'],
	'deployment.environment': ['production', 'production', 'staging'],
};

export const sampleLabels = (
	keys: string[],
	index: number,
): Record<string, string> =>
	Object.fromEntries(
		keys.map((key) => [
			key,
			SAMPLE_LABEL_VALUES[key]?.[index] ?? `${key}-${index + 1}`,
		]),
	);

export type Scope = Record<string, string | boolean | Record<string, string>>;

export function sampleScope(
	labels: Record<string, string>,
	status: NotificationStatus,
	ruleName: string,
	index: number,
): Scope {
	const firing = status === 'firing';
	const value = ['2.41', '3.08', '2.17'][index] ?? '2.5';
	return {
		labels,
		'alert.value': value,
		value,
		'alert.status': status,
		'alert.starts_at': '2026-12-01T14:02:00Z',
		'alert.ends_at': firing ? '' : '2026-12-01T14:19:00Z',
		'alert.is_firing': firing,
		'alert.is_resolved': !firing,
		'alert.is_recovering': false,
		'alert.is_missing_data': false,
		'alert.is_test': false,
		'rule.name': ruleName || 'Untitled alert',
		'rule.severity': 'critical',
		'rule.threshold.value': '2',
		threshold: '2',
		'rule.threshold.op': 'above',
		'rule.threshold.recovery_value': '1.5',
		'rule.type': 'traces',
		'rule.url': 'https://signoz.example.com/alerts/edit?ruleId=42',
		'log.url': 'https://signoz.example.com/logs/logs-explorer?compositeQuery=…',
		'trace.url': 'https://signoz.example.com/traces-explorer?compositeQuery=…',
		'exception.url': '',
	};
}
