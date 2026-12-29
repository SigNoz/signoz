import { lazy, Suspense, useMemo } from 'react';

import type { StreamingToolCall } from '../../types';
import ChartLoader from '../NozChart/ChartLoader';

import { toSavedPanelCall } from './toSavedPanelCall';

const SavedPanelChart = lazy(() => import('./SavedPanelChart'));

interface SavedPanelToolCallProps {
	id: string;
	toolCall: StreamingToolCall;
}

/** The chart of a tool call that ran a saved dashboard panel; nothing for any other call. */
export default function SavedPanelToolCall({
	id,
	toolCall,
}: SavedPanelToolCallProps): JSX.Element | null {
	const call = useMemo(() => toSavedPanelCall(toolCall), [toolCall]);

	if (!call) {
		return null;
	}

	return (
		<Suspense fallback={<ChartLoader />}>
			<SavedPanelChart id={id} call={call} />
		</Suspense>
	);
}
