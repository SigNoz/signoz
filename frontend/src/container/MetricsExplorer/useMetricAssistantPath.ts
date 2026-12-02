import { useAssistantState } from 'container/AIAssistant/pageContext/hooks/useAssistantState';

/** Adds the metric a drawer or Inspect shows as the focused path. */
export function useMetricAssistantPath(metricName: string | null): void {
	useAssistantState(
		() =>
			metricName
				? { path: [{ target: { kind: 'metric', resourceId: metricName } }] }
				: null,
		{ focused: true },
	);
}
