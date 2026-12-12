import { useEffect, useRef } from 'react';
import {
	DataShapeDTO,
	StreamStateDTO,
	KnownDataSignalDTO,
	KnownDataViewKeyDTO,
} from '@signozhq/noz-client';
import { toVisibleFields } from 'container/AIAssistant/pageContext/utils/explorerViews';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import type { OptionsQuery } from 'container/OptionsMenu/types';
import { validateQuery } from 'utils/queryValidationUtils';

interface LiveLogsAssistantContext {
	/** The builder's filter; the stream switches only to one that validates. */
	filterExpression?: string;
	isPlaying: boolean;
	options: Pick<OptionsQuery, 'format' | 'selectColumns'>;
}

/** Adds the live log list: the filter the stream runs, its columns and format, and whether it is paused. */
export function useLiveLogsAssistantContext({
	filterExpression,
	isPlaying,
	options,
}: LiveLogsAssistantContext): void {
	const expression = filterExpression?.trim() || '';
	const streamFilterRef = useRef('');

	useEffect(() => {
		if (validateQuery(expression).isValid) {
			streamFilterRef.current = expression;
		}
	}, [expression]);

	useAssistantContext({
		state: () => {
			const streamFilter = streamFilterRef.current;
			return {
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
			};
		},
	});
}
