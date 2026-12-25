import type { TableColumnDef } from '../types';
import { getColumnWidthStyle, getFillColumnIndex } from '../utils';

const column = (
	id: string,
	width?: TableColumnDef<unknown>['width'],
): TableColumnDef<unknown> => ({
	id,
	header: id,
	cell: (): null => null,
	width,
});

describe('getFillColumnIndex', () => {
	it('fills the last column by default', () => {
		expect(getFillColumnIndex([column('a'), column('b')])).toBe(1);
	});

	it('fills the previous column when the last passes it on', () => {
		expect(
			getFillColumnIndex([
				column('a'),
				column('b'),
				column('actions', { fixed: '96px', passLastColumnFill: true }),
			]),
		).toBe(1);
	});
});

describe('getColumnWidthStyle', () => {
	it('keeps the fixed width of the filling column when the table overflows', () => {
		expect(
			getColumnWidthStyle(column('actions', { fixed: 110 }), undefined, true),
		).toStrictEqual({ width: '100%', minWidth: 110 });
	});
});
