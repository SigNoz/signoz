export const observabilityTools = {
	AWSCloudwatch: 'AWS Cloudwatch',
	DataDog: 'DataDog',
	NewRelic: 'New Relic',
	GrafanaPrometheus: 'Grafana / Prometheus',
	AzureAppMonitor: 'Azure App Monitor',
	GCPNativeO11yTools: 'GCP-native o11y tools',
	Honeycomb: 'Honeycomb',
	SigNozSelfHosted: 'SigNoz (self-hosted)',
	SigNozCloud: 'SigNoz Cloud (another workspace)',
	None: 'None/Starting fresh',
	Others: 'Others',
};

export type ObservabilityTool = keyof typeof observabilityTools;
