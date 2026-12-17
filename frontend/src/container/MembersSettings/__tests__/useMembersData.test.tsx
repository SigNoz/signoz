import {
	TypesUserListOrderDTO,
	TypesUserListSortDTO,
	type TypesUserDTO,
} from 'api/generated/services/sigNoz.schemas';
import { rest, server } from 'mocks-server/server';
import { AllTheProviders, renderHook, waitFor } from 'tests/test-utils';

import { MEMBERS_DEFAULT_ORDER, MEMBERS_DEFAULT_SORT } from '../constants';
import { MEMBERS_DEFAULT_QUERY } from '../list.config';
import { useMembersData } from '../useMembersData';
import { MemberStatus } from '../utils';

const USERS_URL = 'http://localhost/api/v3/users';

const DEFAULT_SORT = {
	sort: MEMBERS_DEFAULT_SORT,
	order: MEMBERS_DEFAULT_ORDER,
};

const ADA: TypesUserDTO = {
	id: 'u1',
	displayName: 'Ada',
	email: 'ada@signoz.io',
	status: 'active',
	createdAt: '2026-01-02T03:04:05Z',
	updatedAt: '2026-01-02T03:04:05Z',
	orgId: 'org-1',
	isRoot: false,
};

type RequestSpy = jest.MockedFunction<(params: Record<string, string>) => void>;

function answerUsers(users: TypesUserDTO[], total: number): RequestSpy {
	const onRequest = jest.fn() as RequestSpy;
	server.use(
		rest.get(USERS_URL, (req, res, ctx) => {
			onRequest(Object.fromEntries(req.url.searchParams));
			return res(
				ctx.status(200),
				ctx.json({
					status: 'success',
					data: { users, total, reservedKeywords: ['email', 'name'] },
				}),
			);
		}),
	);
	return onRequest;
}

function answerError(status: number, code: string, message: string): void {
	server.use(
		rest.get(USERS_URL, (_req, res, ctx) =>
			res(
				ctx.status(status),
				ctx.json({ status: 'error', error: { code, message } }),
			),
		),
	);
}

describe('useMembersData', () => {
	it('requests the page, the query and the sort, and returns rows and the total', async () => {
		const onRequest = answerUsers([ADA], 21);

		const { result } = renderHook(
			() =>
				useMembersData({
					query: MEMBERS_DEFAULT_QUERY,
					page: 2,
					sort: TypesUserListSortDTO.email,
					order: TypesUserListOrderDTO.asc,
					enabled: true,
				}),
			{ wrapper: AllTheProviders },
		);

		await waitFor(() => expect(result.current.total).toBe(21));
		expect(onRequest).toHaveBeenCalledWith({
			limit: '20',
			offset: '20',
			sort: 'email',
			order: 'asc',
			query: MEMBERS_DEFAULT_QUERY,
		});
		expect(result.current.members).toStrictEqual([
			expect.objectContaining({
				id: 'u1',
				name: 'Ada',
				status: MemberStatus.Active,
			}),
		]);
		expect(result.current.reservedKeywords).toStrictEqual(['email', 'name']);
	});

	it('leaves out an empty query', async () => {
		const onRequest = answerUsers([], 0);

		renderHook(
			() => useMembersData({ query: '', page: 1, ...DEFAULT_SORT, enabled: true }),
			{
				wrapper: AllTheProviders,
			},
		);

		await waitFor(() => expect(onRequest).toHaveBeenCalled());
		expect(onRequest).toHaveBeenCalledWith({
			limit: '20',
			offset: '0',
			sort: 'created_at',
			order: 'desc',
		});
	});

	it('reports a rejected filter as a query error, not a failure', async () => {
		answerError(400, 'user_list_filter_invalid', 'invalid filter query: foo');

		const { result } = renderHook(
			() =>
				useMembersData({
					query: "foo = 'x'",
					page: 1,
					...DEFAULT_SORT,
					enabled: true,
				}),
			{ wrapper: AllTheProviders },
		);

		await waitFor(() =>
			expect(result.current.queryError).toBe('invalid filter query: foo'),
		);
		expect(result.current.isError).toBe(false);
		expect(result.current.members).toStrictEqual([]);
		expect(result.current.total).toBe(0);
	});

	it('reports any other error as a failure', async () => {
		answerError(500, 'internal', 'boom');

		const { result } = renderHook(
			() =>
				useMembersData({
					query: MEMBERS_DEFAULT_QUERY,
					page: 1,
					...DEFAULT_SORT,
					enabled: true,
				}),
			{ wrapper: AllTheProviders },
		);

		await waitFor(() => expect(result.current.isError).toBe(true));
		expect(result.current.queryError).toBeNull();
	});
});
