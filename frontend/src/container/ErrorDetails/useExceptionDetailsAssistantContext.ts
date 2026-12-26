import { KnownContextTargetKindDTO } from '@signozhq/noz-client';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import type { PayloadProps as ExceptionEvent } from 'types/api/errors/getByErrorTypeAndService';

/** Adds the exception as the page's root, and the span the open event was recorded on as the focused path; no message or stack trace. */
export function useExceptionDetailsAssistantContext({
	groupID,
	exceptionType,
	serviceName,
	timestamp,
	traceID,
	spanID,
}: ExceptionEvent): void {
	useAssistantContext({
		root: {
			kind: 'exception',
			resourceId: groupID,
			resourceName: exceptionType,
		},
		state: () => ({
			settings: [{ name: 'service_name', value: serviceName }],
		}),
		path: () => [
			{ target: { kind: KnownContextTargetKindDTO.trace, resourceId: traceID } },
			{
				target: { kind: KnownContextTargetKindDTO.span, resourceId: spanID },
				state: { time: { mode: 'instant', atMs: Date.parse(timestamp) } },
			},
		],
		focused: true,
	});
}
