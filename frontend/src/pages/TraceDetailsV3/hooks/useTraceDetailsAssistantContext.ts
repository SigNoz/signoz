import {
	KnownContextTargetKindDTO,
	KnownNavigationKeyDTO,
} from '@signozhq/noz-client';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import { useAppParams } from 'lib/router/useAppParams';
import { parseAsString, useQueryState } from 'nuqs';

import { TraceDetailsTab } from '../constants';
import { useTraceDetailsTab } from './useTraceDetailsTab';

const TAB_NAVIGATION_KEYS: Record<TraceDetailsTab, KnownNavigationKeyDTO> = {
	[TraceDetailsTab.Overview]: KnownNavigationKeyDTO.overview,
	[TraceDetailsTab.Thread]: KnownNavigationKeyDTO.thread,
};

/** Adds the trace, its open tab and the selected span, which both tabs keep in the URL. */
export function useTraceDetailsAssistantContext(): void {
	const { id: traceId } = useAppParams<'id'>();
	const [tab] = useTraceDetailsTab();
	const [spanId] = useQueryState('spanId', parseAsString);

	useAssistantContext({
		root: { kind: KnownContextTargetKindDTO.trace, resourceId: traceId },
		tab: TAB_NAVIGATION_KEYS[tab],
		path: () =>
			spanId
				? [
						{
							target: { kind: KnownContextTargetKindDTO.span, resourceId: spanId },
						},
					]
				: null,
		focused: !!spanId,
	});
}
