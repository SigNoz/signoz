import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';

/** Adds the metric a drawer or Inspect shows as the focused path. */
export function useMetricAssistantPath(metricName: string | null): void {
	useAssistantContext({
		path: () =>
			metricName ? [{ target: { kind: 'metric', resourceId: metricName } }] : null,
		focused: true,
	});
}
