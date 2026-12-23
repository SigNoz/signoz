import type { TemplateSnippet } from './types';

export interface TemplateHelpItem {
	syntax: string;
	label: string;
}

export interface TemplateHelpSection {
	id: string;
	title: string;
	items: TemplateHelpItem[];
}

// Every function here is covered by the engine's TestExpandTemplateFunctions.
export const TEMPLATE_HELP_SECTIONS: TemplateHelpSection[] = [
	{
		id: 'variables',
		title: 'Variables',
		items: [
			{
				syntax: '$value',
				label: 'Value that crossed the threshold ($alert.value)',
			},
			{
				syntax: '$threshold',
				label: 'Configured threshold ($rule.threshold.value)',
			},
			{ syntax: '$labels.<key>', label: 'A label on the alert' },
			{
				syntax: '$log.url $trace.url $exception.url',
				label: "The alert's logs, traces or exceptions, by signal",
			},
		],
	},
	{
		id: 'conditions',
		title: 'Conditions',
		items: [
			{
				syntax: '{{ if $alert.is_firing }}…{{ end }}',
				label: 'Only while firing',
			},
			{ syntax: '{{ else if … }} {{ else }}', label: 'Other branches' },
			{
				syntax: '{{ if eq $rule.severity "critical" }}',
				label: 'Compare: eq, ne, lt, gt',
			},
			{ syntax: '{{ if $env | match "^prod" }}', label: 'Regex match' },
		],
	},
	{
		id: 'loops',
		title: 'Loops',
		items: [
			{
				syntax: '{{ range $key, $value := $labels }}…{{ end }}',
				label: 'Repeat for each label',
			},
		],
	},
	{
		id: 'functions',
		title: 'Functions',
		items: [
			{ syntax: '{{ $env | toUpper }}', label: 'Also toLower, title' },
			{ syntax: '{{ $text | trimSpace }}', label: 'Trim whitespace' },
			{
				syntax: '{{ $host | reReplaceAll "^([^.]+)\\..*" "$1" }}',
				label: 'Regex replace',
			},
			{ syntax: '{{ stringSlice $a $b | join ", " }}', label: 'Join values' },
			{ syntax: '{{ $query | urlescape }}', label: 'Escape for a URL' },
		],
	},
	{
		id: 'time',
		title: 'Time formatting',
		items: [
			{
				syntax: '{{ $alert.starts_at | date "Jan 2, 15:04 MST" }}',
				label: 'Layout uses Go’s reference time',
			},
			{
				syntax: '{{ $alert.starts_at | tz "Asia/Kolkata" | date "15:04" }}',
				label: 'Convert time zone',
			},
			{
				syntax: '{{ $alert.starts_at | since | humanizeDuration }}',
				label: 'Duration, e.g. 1h 2m 5s',
			},
			{ syntax: '{{ now | date "2006-01-02" }}', label: 'Current time' },
		],
	},
];

export const EXAMPLE_TEMPLATES: TemplateSnippet[] = [
	{
		id: 'labels-table',
		label: 'Labels as a table',
		text: [
			'| Label | Value |',
			'| --- | --- |',
			'{{ range $key, $value := $labels }}| {{ $key }} | {{ $value }} |',
			'{{ end }}',
		].join('\n'),
	},
	{
		id: 'firing-vs-resolved',
		label: 'Firing vs resolved',
		text: [
			'{{ if $alert.is_firing }}',
			'**Firing:** $rule.name is at $alert.value (threshold $rule.threshold.value).',
			'{{ else }}',
			'**Resolved:** $rule.name is back within its threshold.',
			'{{ end }}',
		].join('\n'),
	},
	{
		id: 'related-links',
		label: 'Links to logs and traces',
		text: [
			'{{ if $log.url }}[View logs]($log.url){{ end }}',
			'{{ if $trace.url }}[View traces]($trace.url){{ end }}',
		].join('\n'),
	},
	{
		id: 'start-time',
		label: 'When it started',
		text:
			'Started {{ $alert.starts_at | date "Jan 2, 15:04 MST" }} ({{ $alert.starts_at | since | humanizeDuration }} ago).',
	},
];
