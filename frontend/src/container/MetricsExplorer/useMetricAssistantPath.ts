import {
	KnownContextTargetKindDTO,
	type KnownNavigationKeyDTO,
} from '@signozhq/noz-client';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';

/** Adds the metric a drawer or Inspect shows as the focused path; `view` tells apart screens of one metric. */
export function useMetricAssistantPath(
	metricName: string | null,
	view?: KnownNavigationKeyDTO,
): void {
	useAssistantContext({
		path: () =>
			metricName
				? [
						{
							target: {
								kind: KnownContextTargetKindDTO.metric,
								resourceId: metricName,
							},
							state: view ? { activeViewPath: [view] } : undefined,
						},
					]
				: null,
		focused: true,
	});
}
