import {
	TypesUserListOrderDTO,
	TypesUserListSortDTO,
	type TypesUserDTO,
} from 'api/generated/services/sigNoz.schemas';

import { MemberStatus, toMemberRow, toMembersSort } from '../utils';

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

describe('toMembersSort', () => {
	it('maps a column sort to the API sort', () => {
		expect(toMembersSort({ columnName: 'name', order: 'asc' })).toStrictEqual({
			sort: TypesUserListSortDTO.email,
			order: TypesUserListOrderDTO.asc,
		});
		expect(
			toMembersSort({ columnName: 'joinedOn', order: 'desc' }),
		).toStrictEqual({
			sort: TypesUserListSortDTO.created_at,
			order: TypesUserListOrderDTO.desc,
		});
	});

	it('falls back to the newest first for a cleared sort', () => {
		expect(toMembersSort(null)).toStrictEqual({
			sort: TypesUserListSortDTO.created_at,
			order: TypesUserListOrderDTO.desc,
		});
	});

	it('falls back to the newest first for a column the API cannot sort by', () => {
		expect(toMembersSort({ columnName: 'status', order: 'asc' })).toStrictEqual({
			sort: TypesUserListSortDTO.created_at,
			order: TypesUserListOrderDTO.desc,
		});
	});
});
