import {
	TypesUserListOrderDTO,
	TypesUserListSortDTO,
	type TypesUserDTO,
} from 'api/generated/services/sigNoz.schemas';

import { MEMBERS_DEFAULT_QUERY } from '../list.config';
import {
	MemberStatus,
	statusesOfQuery,
	toSortState,
	toMemberRow,
	toSortParams,
	withStatuses,
} from '../utils';

describe('toMemberRow', () => {
	it('maps a user to a table row', () => {
		const user: TypesUserDTO = {
			id: 'u1',
			displayName: 'Ada',
			email: 'ada@signoz.io',
			status: 'pending_invite',
			createdAt: '2026-01-02T03:04:05Z',
			updatedAt: '2026-02-03T04:05:06Z',
			orgId: 'org-1',
			isRoot: false,
		};

		expect(toMemberRow(user)).toStrictEqual({
			id: 'u1',
			name: 'Ada',
			email: 'ada@signoz.io',
			status: MemberStatus.Invited,
			joinedOn: '2026-01-02T03:04:05.000Z',
			updatedAt: '2026-02-03T04:05:06.000Z',
		});
	});

	it('marks a status it does not know as anonymous', () => {
		expect(
			toMemberRow({
				id: 'u2',
				displayName: '',
				email: 'bo@signoz.io',
				status: 'archived',
				createdAt: '2026-01-02T03:04:05Z',
				updatedAt: '2026-01-02T03:04:05Z',
				orgId: 'org-1',
				isRoot: false,
			}).status,
		).toBe(MemberStatus.Anonymous);
	});
});

describe('statusesOfQuery', () => {
	it('reads the statuses of the default query', () => {
		expect(statusesOfQuery(MEMBERS_DEFAULT_QUERY)).toStrictEqual([
			'active',
			'pending_invite',
		]);
	});

	it('reads none for a status term the filter cannot show', () => {
		expect(statusesOfQuery("status != 'deleted'")).toStrictEqual([]);
	});
});

describe('withStatuses', () => {
	it('replaces the status term and keeps the rest', () => {
		expect(
			withStatuses(`${MEMBERS_DEFAULT_QUERY} AND name CONTAINS 'ada'`, [
				'deleted',
			]),
		).toBe("status = 'deleted' AND name CONTAINS 'ada'");
	});

	it('adds a status term when there is none', () => {
		expect(withStatuses("name CONTAINS 'ada'", ['active', 'deleted'])).toBe(
			"name CONTAINS 'ada' AND status IN ['active', 'deleted']",
		);
	});

	it('drops the status term when no status is picked', () => {
		expect(withStatuses(MEMBERS_DEFAULT_QUERY, [])).toBe('');
	});
});

describe('toSortState', () => {
	it('marks the column the list is sorted by', () => {
		expect(
			toSortState(TypesUserListSortDTO.email, TypesUserListOrderDTO.asc),
		).toStrictEqual({ columnName: 'name', order: 'asc' });
		expect(
			toSortState(TypesUserListSortDTO.created_at, TypesUserListOrderDTO.desc),
		).toStrictEqual({ columnName: 'joinedOn', order: 'desc' });
	});
});

describe('toSortParams', () => {
	it('maps a column sort to the API sort', () => {
		expect(toSortParams({ columnName: 'name', order: 'asc' })).toStrictEqual({
			sort: TypesUserListSortDTO.email,
			order: TypesUserListOrderDTO.asc,
		});
		expect(toSortParams({ columnName: 'joinedOn', order: 'desc' })).toStrictEqual(
			{
				sort: TypesUserListSortDTO.created_at,
				order: TypesUserListOrderDTO.desc,
			},
		);
	});

	it('throws for a column without an API sort', () => {
		expect(() => toSortParams({ columnName: 'status', order: 'asc' })).toThrow(
			'Column "status" is sortable but has no entry in MEMBERS_COLUMN_SORT',
		);
	});
});
