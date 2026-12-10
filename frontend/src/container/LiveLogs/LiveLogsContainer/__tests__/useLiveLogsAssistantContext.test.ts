import {
	type ContextStateDTO,
	KnownAssistantSurfaceDTO,
} from '@signozhq/noz-client';
import type { TelemetryFieldKey } from 'api/v5/v5';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { renderHook } from 'tests/test-utils';

import { useLiveLogsAssistantContext } from '../useLiveLogsAssistantContext';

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
		renderHook(() =>
			useLiveLogsAssistantContext({
				filterExpression: CHECKOUT,
				isPlaying: true,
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

	it('keeps the filter the stream runs while the builder holds one that does not validate', () => {
		const { rerender } = renderHook(
			({ filterExpression }: { filterExpression: string }) =>
				useLiveLogsAssistantContext({
					filterExpression,
					isPlaying: true,
					options: { format: 'list', selectColumns: COLUMNS },
				}),
			{ initialProps: { filterExpression: CHECKOUT } },
		);

		rerender({ filterExpression: "service.name = 'checkout' AND" });

		expect(liveState()?.dataViews?.[0].filter).toStrictEqual({
			expression: CHECKOUT,
		});
	});

	it('marks a paused stream, and sends no filter or columns when there are none', () => {
		renderHook(() =>
			useLiveLogsAssistantContext({
				isPlaying: false,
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
