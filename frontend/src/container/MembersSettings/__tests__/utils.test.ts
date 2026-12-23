import {
	TypesUserListOrderDTO,
	TypesUserListSortDTO,
	type TypesUserDTO,
} from 'api/generated/services/sigNoz.schemas';

import { MEMBERS_DEFAULT_QUERY } from '../list.config';
import {
	MemberStatus,
	statusesOfQuery,
	toColumnSortOrder,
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

describe('toColumnSortOrder', () => {
	it('marks the column the list is sorted by', () => {
		expect(
			toColumnSortOrder(
				'name',
				TypesUserListSortDTO.email,
				TypesUserListOrderDTO.asc,
			),
		).toBe('ascend');
		expect(
			toColumnSortOrder(
				'joinedOn',
				TypesUserListSortDTO.created_at,
				TypesUserListOrderDTO.desc,
			),
		).toBe('descend');
	});

	it('leaves every other column unmarked', () => {
		expect(
			toColumnSortOrder(
				'name',
				TypesUserListSortDTO.created_at,
				TypesUserListOrderDTO.desc,
			),
		).toBeNull();
	});
});

describe('toSortParams', () => {
	it('maps a column sort to the API sort', () => {
		expect(toSortParams({ columnKey: 'name', order: 'ascend' })).toStrictEqual({
			sort: TypesUserListSortDTO.email,
			order: TypesUserListOrderDTO.asc,
		});
		expect(
			toSortParams({ columnKey: 'joinedOn', order: 'descend' }),
		).toStrictEqual({
			sort: TypesUserListSortDTO.created_at,
			order: TypesUserListOrderDTO.desc,
		});
	});

	it('throws for a column without an API sort', () => {
		expect(() => toSortParams({ columnKey: 'status', order: 'ascend' })).toThrow(
			'Column "status" is sortable but has no entry in MEMBERS_COLUMN_SORT',
		);
	});

	it('throws for a cleared sort', () => {
		expect(() => toSortParams({ columnKey: 'name', order: null })).toThrow(
			'The members sort was cleared; SORT_DIRECTIONS must not allow it',
		);
	});
});
