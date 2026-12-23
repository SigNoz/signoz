import datadogLogoUrl from '@/assets/Logos/datadog.svg';

export const CONNECTOR_LOGOS = {
	datadog: { src: datadogLogoUrl, alt: 'Datadog' },
} as const;

export type ConnectorLogoKey = keyof typeof CONNECTOR_LOGOS;
