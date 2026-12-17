import type { TypesUserDTO } from 'api/generated/services/sigNoz.schemas';

import { MEMBERS_DEFAULT_QUERY } from '../list.config';
import {
	MemberStatus,
	statusesOfQuery,
	toMemberRow,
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

	it('fills what the API leaves out', () => {
		expect(toMemberRow({ id: 'u2' })).toStrictEqual({
			id: 'u2',
			name: undefined,
			email: '',
			status: MemberStatus.Anonymous,
			joinedOn: null,
			updatedAt: null,
		});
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
