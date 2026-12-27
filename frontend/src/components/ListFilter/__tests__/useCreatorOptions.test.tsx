import { keepPreviousData } from '@tanstack/react-query';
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
const ENABLED = { query: { enabled: true, placeholderData: keepPreviousData } };

function orgUser(id: string, email: string, displayName: string): TypesUserDTO {
	return {
		id,
		email,
		displayName,
		orgId: 'org-1',
		isRoot: false,
		status: 'active',
		createdAt: '2026-01-01T00:00:00Z',
		updatedAt: '2026-01-01T00:00:00Z',
	};
}

function usersResult(users: TypesUserDTO[]): ReturnType<typeof useListUsersV3> {
	return {
		data: {
			data: { users, total: users.length, reservedKeywords: [] },
			status: 'success',
		},
		isFetching: false,
		isPlaceholderData: false,
	} as ReturnType<typeof useListUsersV3>;
}

function mockUsers(users: TypesUserDTO[]): void {
	jest.mocked(useListUsersV3).mockReturnValue(usersResult(users));
}

describe('useCreatorOptions', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		jest.mocked(useDebounce).mockImplementation((value) => value);
	});

	it('lists the first page of users by email with display names', async () => {
		server.use(setupAuthzAdmin());
		mockUsers([orgUser('1', 'alice@signoz.io', 'Alice')]);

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
		mockUsers([orgUser('2', 'bob@signoz.io', 'Bob')]);

		const { result } = renderHook(() => useCreatorOptions(ARGS), {
			wrapper: AllTheProviders,
		});
		await waitFor(() => expect(result.current.onSearch).toBeDefined());

		act(() => result.current.onSearch?.("bo'b\\"));

		expect(result.current.searchValue).toBe("bo'b\\");
		expect(useDebounce).toHaveBeenLastCalledWith("bo'b\\", 300);
		expect(useListUsersV3).toHaveBeenLastCalledWith(
			{
				...FIRST_PAGE,
				query: "'bo\\'b\\\\'",
			},
			ENABLED,
		);
		expect(result.current.options).toStrictEqual([
			{ email: 'bob@signoz.io', label: 'Bob (bob@signoz.io)' },
		]);
	});

	it('holds the shown list, me included, until the search answers', async () => {
		server.use(setupAuthzAdmin());
		const firstPage = usersResult([orgUser('1', 'alice@signoz.io', 'Alice')]);
		jest.mocked(useListUsersV3).mockReturnValue(firstPage);

		const { result, rerender } = renderHook(() => useCreatorOptions(ARGS), {
			wrapper: AllTheProviders,
		});
		await waitFor(() => expect(result.current.onSearch).toBeDefined());
		const shownBefore = result.current.options;

		jest.mocked(useListUsersV3).mockReturnValue({
			...firstPage,
			isFetching: true,
			isPlaceholderData: true,
		} as ReturnType<typeof useListUsersV3>);
		act(() => result.current.onSearch?.('bo'));

		expect(result.current.options).toStrictEqual(shownBefore);
		expect(result.current.isLoading).toBe(true);

		mockUsers([orgUser('2', 'bob@signoz.io', 'Bob')]);
		rerender();

		expect(result.current.options).toStrictEqual([
			{ email: 'bob@signoz.io', label: 'Bob (bob@signoz.io)' },
		]);
		expect(result.current.isLoading).toBe(false);
	});

	it('reports loading while the typed text waits out the debounce', async () => {
		server.use(setupAuthzAdmin());
		mockUsers([orgUser('1', 'alice@signoz.io', 'Alice')]);
		jest.mocked(useDebounce).mockImplementation(() => '');

		const { result } = renderHook(() => useCreatorOptions(ARGS), {
			wrapper: AllTheProviders,
		});
		await waitFor(() => expect(result.current.onSearch).toBeDefined());

		act(() => result.current.onSearch?.('bo'));

		expect(result.current.isLoading).toBe(true);
		expect(useListUsersV3).toHaveBeenLastCalledWith(FIRST_PAGE, ENABLED);
	});

	it('does not fetch or search without list:user and falls back to me and the page authors, sorted', async () => {
		server.use(setupAuthzDeny(UserListPermission));
		jest.mocked(useListUsersV3).mockReturnValue({
			data: undefined,
			isFetching: false,
		} as ReturnType<typeof useListUsersV3>);
		const args = {
			...ARGS,
			fallbackEmails: ['zed@signoz.io', 'author@signoz.io'],
		};

		const { result } = renderHook(() => useCreatorOptions(args), {
			wrapper: AllTheProviders,
		});

		await waitFor(() => expect(useListUsersV3).toHaveBeenCalled());
		expect(useListUsersV3).not.toHaveBeenCalledWith(expect.anything(), ENABLED);
		expect(result.current).toStrictEqual({
			options: [
				{ email: 'me@signoz.io', label: 'me@signoz.io (me)' },
				{ email: 'author@signoz.io', label: 'author@signoz.io' },
				{ email: 'zed@signoz.io', label: 'zed@signoz.io' },
			],
		});
	});
});
