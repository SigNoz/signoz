import {
	type ContextStateDTO,
	KnownAssistantSurfaceDTO,
} from '@signozhq/noz-client';
import type { TelemetryFieldKey } from 'api/v5/v5';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { useEventSource } from 'providers/EventSource';
import { renderHook } from 'tests/test-utils';

import { useLiveLogsAssistantContext } from '../useLiveLogsAssistantContext';
import { mockEventSource } from './liveLogsTestUtils';

jest.mock('providers/EventSource', () => ({
	useEventSource: jest.fn(),
}));

const CHECKOUT = "service.name = 'checkout'";
const COLUMNS: TelemetryFieldKey[] = [
	{ name: 'body', fieldContext: 'log' },
	{ name: 'service.name', fieldContext: 'resource' },
];

function liveState(): ContextStateDTO | null | undefined {
	return snapshotAssistantContext({
		surface: KnownAssistantSurfaceDTO.loglive,
		activeViewPath: [],
	})?.state;
}

describe('useLiveLogsAssistantContext', () => {
	it('sends the playing stream with its filter, columns and format', () => {
		jest
			.mocked(useEventSource)
			.mockReturnValue(
				mockEventSource({ isPlaying: true, streamFilter: CHECKOUT }),
			);

		renderHook(() =>
			useLiveLogsAssistantContext({
				options: { format: 'raw', selectColumns: COLUMNS },
			}),
		);

		expect(liveState()?.stream).toBe('active');
		expect(liveState()?.dataViews).toStrictEqual([
			{
				key: 'live_log_list',
				shape: 'list',
				signal: 'logs',
				filter: { expression: CHECKOUT },
				visibleFields: [
					{ name: 'body', fieldContext: 'log' },
					{ name: 'service.name', fieldContext: 'resource' },
				],
				settings: [{ name: 'format', value: 'raw' }],
			},
		]);
	});

	it('marks a paused stream, and sends no filter or columns when there are none', () => {
		jest
			.mocked(useEventSource)
			.mockReturnValue(mockEventSource({ isPlaying: false, streamFilter: '' }));

		renderHook(() =>
			useLiveLogsAssistantContext({
				options: { format: 'list', selectColumns: [] },
			}),
		);

		expect(liveState()?.stream).toBe('paused');
		expect(liveState()?.dataViews).toStrictEqual([
			{
				key: 'live_log_list',
				shape: 'list',
				signal: 'logs',
				settings: [{ name: 'format', value: 'list' }],
			},
		]);
	});
});
