import { act, renderHook } from 'tests/test-utils';
import { initialQueriesMap } from 'constants/queryBuilder';
import { useIsTextSelected } from 'hooks/useIsTextSelected';
import { serialize } from 'lib/compositeQuery/serializer';
import { useUrlParts } from 'lib/urlParams/useUrlParts';

import { buildAuditLog } from '../../__tests__/auditLogFixture';
import { useAuditLogDetail } from '../useAuditLogDetail';

jest.mock('hooks/useIsTextSelected');
jest.mock('lib/urlParams/useUrlParts');

const mockIsTextSelected = jest.fn<boolean, []>();
let queryId = 'query-a';

const first = buildAuditLog({ id: 'log-1' });
const second = buildAuditLog({ id: 'log-2' });

beforeEach(() => {
	queryId = 'query-a';
	mockIsTextSelected.mockReturnValue(false);
	jest.mocked(useIsTextSelected).mockReturnValue(mockIsTextSelected);
	jest
		.mocked(useUrlParts)
		.mockImplementation(() =>
			serialize({ ...initialQueriesMap.logs, id: queryId }),
		);
});

describe('useAuditLogDetail', () => {
	it('starts with no active log', () => {
		const { result } = renderHook(() => useAuditLogDetail());

		expect(result.current.activeLog).toBeNull();
	});

	it('opens the log it is given', () => {
		const { result } = renderHook(() => useAuditLogDetail());

		act(() => result.current.handleSetActiveLog(first));

		expect(result.current.activeLog).toStrictEqual(first);
	});

	it('switches to another log', () => {
		const { result } = renderHook(() => useAuditLogDetail());

		act(() => result.current.handleSetActiveLog(first));
		act(() => result.current.handleSetActiveLog(second));

		expect(result.current.activeLog).toStrictEqual(second);
	});

	it('closes when the active log is selected again', () => {
		const { result } = renderHook(() => useAuditLogDetail());

		act(() => result.current.handleSetActiveLog(first));
		act(() => result.current.handleSetActiveLog(first));

		expect(result.current.activeLog).toBeNull();
	});

	it('ignores a selection made while text is selected', () => {
		mockIsTextSelected.mockReturnValue(true);
		const { result } = renderHook(() => useAuditLogDetail());

		act(() => result.current.handleSetActiveLog(first));

		expect(result.current.activeLog).toBeNull();
	});

	it('closes on handleCloseLogDetail', () => {
		const { result } = renderHook(() => useAuditLogDetail());

		act(() => result.current.handleSetActiveLog(first));
		act(() => result.current.handleCloseLogDetail());

		expect(result.current.activeLog).toBeNull();
	});

	it('closes when the query in the URL changes', () => {
		const { result, rerender } = renderHook(() => useAuditLogDetail());
		act(() => result.current.handleSetActiveLog(first));

		queryId = 'query-b';
		rerender();

		expect(result.current.activeLog).toBeNull();
	});

	it('stays open when the query in the URL is unchanged', () => {
		const { result, rerender } = renderHook(() => useAuditLogDetail());
		act(() => result.current.handleSetActiveLog(first));

		rerender();

		expect(result.current.activeLog).toStrictEqual(first);
	});
});
