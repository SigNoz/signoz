import {
	DataShapeDTO,
	StreamStateDTO,
	KnownDataSignalDTO,
	KnownDataViewKeyDTO,
} from '@signozhq/noz-client';
import { toVisibleFields } from 'container/AIAssistant/pageContext/utils/explorerViews/visibleFields';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import type { OptionsQuery } from 'container/OptionsMenu/types';
import { useEventSource } from 'providers/EventSource';

/** Adds the live log list: the filter the stream runs, its columns and format, and whether it is paused. */
export function useLiveLogsAssistantContext(
	options: Pick<OptionsQuery, 'format' | 'selectColumns'>,
): void {
	const { isPlaying, streamFilter } = useEventSource();

	useAssistantContext({
		state: () => ({
			stream: isPlaying ? StreamStateDTO.active : StreamStateDTO.paused,
			dataViews: [
				{
					key: KnownDataViewKeyDTO.live_log_list,
					shape: DataShapeDTO.list,
					signal: KnownDataSignalDTO.logs,
					filter: streamFilter ? { expression: streamFilter } : undefined,
					visibleFields: options.selectColumns.length
						? toVisibleFields(options.selectColumns)
						: undefined,
					settings: [{ name: 'format', value: options.format }],
				},
			],
		}),
	});
}
