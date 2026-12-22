import { renderHook } from 'tests/test-utils';
import { TelemetryFieldKey } from 'api/v5/v5';
import { FontSize } from 'container/OptionsMenu/types';
import type { FieldDataType } from 'types/api/v5/queryRange';

import { useAuditLogColumns } from '../useAuditLogColumns';

jest.mock('hooks/logs/useIsBodyJsonEnabled', () => ({
	useIsBodyJsonEnabled: (): boolean => false,
}));

const column = (
	name: string,
	fieldContext: TelemetryFieldKey['fieldContext'],
	fieldDataType: TelemetryFieldKey['fieldDataType'],
): TelemetryFieldKey => ({ name, signal: 'logs', fieldContext, fieldDataType });

const removableByHeader = (
	selectedColumns: TelemetryFieldKey[],
): Record<string, boolean | undefined> => {
	const { result } = renderHook(() =>
		useAuditLogColumns({ fontSize: FontSize.SMALL, selectedColumns }),
	);
	return Object.fromEntries(
		result.current.map((c) => [String(c.header), c.enableRemove]),
	);
};

describe('useAuditLogColumns', () => {
	it.each<FieldDataType>(['', 'string', '[]string'])(
		'keeps body required when it arrives with data type "%s"',
		(fieldDataType) => {
			const removable = removableByHeader([column('body', 'log', fieldDataType)]);

			expect(removable.Body).toBe(false);
		},
	);

	it('lets an optional column be removed', () => {
		const removable = removableByHeader([
			column('signoz.resource.kind', 'resource', 'string'),
		]);

		expect(removable['Signoz Resource Kind']).toBe(true);
	});

	it('adds a header filter to the email, event name and resource kind columns only', () => {
		const { result } = renderHook(() =>
			useAuditLogColumns({
				fontSize: FontSize.SMALL,
				selectedColumns: [
					column('timestamp', 'log', ''),
					column('signoz.principal.email', 'attribute', 'string'),
					column('event_name', 'log', 'string'),
					column('signoz.resource.kind', 'resource', 'string'),
					column('signoz.resource.id', 'resource', 'string'),
				],
			}),
		);

		expect(
			Object.fromEntries(
				result.current.map((c) => [String(c.header), Boolean(c.headerFilter)]),
			),
		).toStrictEqual({
			'': false,
			Timestamp: false,
			'Signoz Principal Email': true,
			'Event Name': true,
			'Signoz Resource Kind': true,
			'Signoz Resource Id': false,
		});
	});
});
