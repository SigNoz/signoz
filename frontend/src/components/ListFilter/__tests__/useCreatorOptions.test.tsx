import type { TypesUserDTO } from 'api/generated/services/sigNoz.schemas';
import { useListUsersV3 } from 'api/generated/services/users';
import useDebounce from 'hooks/useDebounce';
import { UserListPermission } from 'lib/authz/hooks/useAuthZ/permissions/user.permissions';
import {
	setupAuthzAdmin,
	setupAuthzDeny,
} from 'lib/authz/utils/authz-test-utils';
import { server } from 'mocks-server/server';
import { act, AllTheProviders, renderHook, waitFor } from 'tests/test-utils';

import { useCreatorOptions } from '../useCreatorOptions';

jest.mock('api/generated/services/users', () => ({
	...jest.requireActual('api/generated/services/users'),
	useListUsersV3: jest.fn(),
}));

// The delay is asserted on the call; the value passes through at once.
jest.mock('hooks/useDebounce', () => ({
	__esModule: true,
	default: jest.fn((value: unknown) => value),
}));

const ARGS = {
	currentUserEmail: 'me@signoz.io',
	fallbackEmails: ['author@signoz.io'],
};

const FIRST_PAGE = { limit: 50, sort: 'email', order: 'asc' };
const ENABLED = { query: { enabled: true, keepPreviousData: true } };

function mockUsers(users: TypesUserDTO[]): void {
	jest.mocked(useListUsersV3).mockReturnValue({
		data: {
			data: { users, total: users.length, reservedKeywords: [] },
			status: 'success',
		},
		isFetching: false,
	} as ReturnType<typeof useListUsersV3>);
}

describe('useCreatorOptions', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	it('lists the first page of users by email with display names', async () => {
		server.use(setupAuthzAdmin());
		mockUsers([{ id: '1', email: 'alice@signoz.io', displayName: 'Alice' }]);

		const { result } = renderHook(() => useCreatorOptions(ARGS), {
			wrapper: AllTheProviders,
		});

		await waitFor(() =>
			expect(useListUsersV3).toHaveBeenLastCalledWith(FIRST_PAGE, ENABLED),
		);
		expect(result.current.options).toStrictEqual([
			{ email: 'me@signoz.io', label: 'me@signoz.io (me)' },
			{ email: 'alice@signoz.io', label: 'Alice (alice@signoz.io)' },
		]);
		expect(result.current.searchValue).toBe('');
	});

	it('searches name and email on the server with the debounced text', async () => {
		server.use(setupAuthzAdmin());
		mockUsers([{ id: '2', email: 'bob@signoz.io', displayName: 'Bob' }]);

		const { result } = renderHook(() => useCreatorOptions(ARGS), {
			wrapper: AllTheProviders,
		});
		await waitFor(() => expect(result.current.onSearch).toBeDefined());

		act(() => result.current.onSearch?.("bo'b"));

		expect(result.current.searchValue).toBe("bo'b");
		expect(useDebounce).toHaveBeenLastCalledWith("bo'b", 300);
		expect(useListUsersV3).toHaveBeenLastCalledWith(
			{
				...FIRST_PAGE,
				query: "name CONTAINS 'bo\\'b' OR email CONTAINS 'bo\\'b'",
			},
			ENABLED,
		);
		expect(result.current.options).toStrictEqual([
			{ email: 'bob@signoz.io', label: 'Bob (bob@signoz.io)' },
		]);
	});

	it('does not fetch or search without list:user and falls back to me and the page authors', async () => {
		server.use(setupAuthzDeny(UserListPermission));
		jest.mocked(useListUsersV3).mockReturnValue({
			data: undefined,
			isFetching: false,
		} as ReturnType<typeof useListUsersV3>);

		const { result } = renderHook(() => useCreatorOptions(ARGS), {
			wrapper: AllTheProviders,
		});

		await waitFor(() => expect(useListUsersV3).toHaveBeenCalled());
		expect(useListUsersV3).not.toHaveBeenCalledWith(expect.anything(), ENABLED);
		expect(result.current).toStrictEqual({
			options: [
				{ email: 'me@signoz.io', label: 'me@signoz.io (me)' },
				{ email: 'author@signoz.io', label: 'author@signoz.io' },
			],
		});
	});
});
