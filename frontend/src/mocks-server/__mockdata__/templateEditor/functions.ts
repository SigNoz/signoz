import {
	type TemplateFunction,
	TemplateFunctionGroup,
} from 'api/notificationTemplates/types';

const buildTemplateFunction = (
	name: string,
	group: TemplateFunctionGroup,
	args: TemplateFunction['args'],
	returns: string,
	description: string,
	example: string,
): TemplateFunction => ({ name, group, args, returns, description, example });

const TEXT = [{ name: 'text', type: 'string' }];

export const templateFunctionsFixture: TemplateFunction[] = [
	buildTemplateFunction(
		'toUpper',
		TemplateFunctionGroup.string,
		TEXT,
		'string',
		'Converts text to uppercase',
		'{{ $alert.status | toUpper }}',
	),
	buildTemplateFunction(
		'toLower',
		TemplateFunctionGroup.string,
		TEXT,
		'string',
		'Converts text to lowercase',
		'{{ $labels.deployment.environment | toLower }}',
	),
	buildTemplateFunction(
		'title',
		TemplateFunctionGroup.string,
		TEXT,
		'string',
		'Capitalizes the first letter of each word',
		'{{ $rule.severity | title }}',
	),
	buildTemplateFunction(
		'trimSpace',
		TemplateFunctionGroup.string,
		TEXT,
		'string',
		'Removes leading and trailing whitespace',
		'{{ $annotations.summary | trimSpace }}',
	),
	buildTemplateFunction(
		'match',
		TemplateFunctionGroup.regex,
		[{ name: 'pattern', type: 'string' }, ...TEXT],
		'bool',
		'Reports whether text matches a regular expression',
		'{{ if $labels.deployment.environment | match "^prod" }}Production impact{{ end }}',
	),
	buildTemplateFunction(
		'reReplaceAll',
		TemplateFunctionGroup.regex,
		[
			{ name: 'pattern', type: 'string' },
			{ name: 'replacement', type: 'string' },
			...TEXT,
		],
		'string',
		'Replaces every match of a regular expression; $1, $2 refer to capture groups',
		'{{ $labels.host.name | reReplaceAll "\\..*" "" }}',
	),
	buildTemplateFunction(
		'stringSlice',
		TemplateFunctionGroup.list,
		[{ name: 'items', type: 'string', variadic: true }],
		'list',
		'Builds a list from the given strings',
		'{{ stringSlice $labels.service.name $labels.deployment.environment | join " / " }}',
	),
	buildTemplateFunction(
		'join',
		TemplateFunctionGroup.list,
		[
			{ name: 'separator', type: 'string' },
			{ name: 'items', type: 'list' },
		],
		'string',
		'Joins a list into one string with a separator',
		'{{ stringSlice "a" "b" "c" | join ", " }}',
	),
	buildTemplateFunction(
		'date',
		TemplateFunctionGroup.time,
		[
			{ name: 'layout', type: 'string' },
			{ name: 't', type: 'time' },
		],
		'string',
		'Formats a time using a Go layout, written as the reference time 2006-01-02 15:04:05',
		'{{ $alert.starts_at | date "Jan 2, 15:04 MST" }}',
	),
	buildTemplateFunction(
		'tz',
		TemplateFunctionGroup.time,
		[
			{ name: 'zone', type: 'string' },
			{ name: 't', type: 'time' },
		],
		'time',
		'Converts a time to an IANA timezone',
		'{{ $alert.starts_at | tz "Asia/Kolkata" | date "15:04 MST" }}',
	),
	buildTemplateFunction(
		'since',
		TemplateFunctionGroup.time,
		[{ name: 't', type: 'time' }],
		'duration',
		'Time elapsed since the given time',
		'{{ $alert.starts_at | since | humanizeDuration }}',
	),
	buildTemplateFunction(
		'humanizeDuration',
		TemplateFunctionGroup.time,
		[{ name: 'seconds', type: 'number|duration' }],
		'string',
		'Formats seconds or a duration as readable text, e.g. 1h 5m 3s',
		'Firing for {{ $alert.starts_at | since | humanizeDuration }}',
	),
	buildTemplateFunction(
		'urlescape',
		TemplateFunctionGroup.url,
		TEXT,
		'string',
		'Encodes text for use as a URL query value',
		'https://wiki.example.com/search?q={{ $labels.service.name | urlescape }}',
	),
];
