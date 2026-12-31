import { Color } from '@signozhq/design-tokens';
import { getLogFieldValue } from 'lib/logs/flatLogData';

import { AuditOutcome, AuditPrincipalType } from '../types';
import {
	asLogRow,
	EMPTY_VALUE,
	getAuditFieldDisplay,
	getColumnHeader,
	getOutcome,
	getPrincipalEmail,
	getRowHoverColor,
	isServiceAccount,
} from '../utils';
import { buildAuditLog } from './auditLogFixture';

describe('utils', () => {
	describe('field getters', () => {
		it('read the values off the log', () => {
			const log = buildAuditLog();

			expect(getOutcome(log, false)).toBe(AuditOutcome.SUCCESS);
			expect(getPrincipalEmail(log, false)).toBe('alice@acme.com');
		});

		it('fall back to the empty marker when a value is missing', () => {
			const log = buildAuditLog({
				attributes: {
					...buildAuditLog().attributes,
					'signoz.principal.email': undefined,
				},
			});

			expect(getPrincipalEmail(log, false)).toBe(EMPTY_VALUE);
		});

		it('read selected fields a narrowed row keeps at the top level', () => {
			const log = Object.assign(buildAuditLog(), {
				attributes: {},
				'signoz.audit.outcome': AuditOutcome.FAILURE,
				'signoz.principal.email': 'bob@acme.com',
				'signoz.principal.type': AuditPrincipalType.SERVICE_ACCOUNT,
			});

			expect(getOutcome(log, false)).toBe(AuditOutcome.FAILURE);
			expect(getPrincipalEmail(log, false)).toBe('bob@acme.com');
			expect(isServiceAccount(log, false)).toBe(true);
		});
	});

	describe('isServiceAccount', () => {
		it.each([
			[AuditPrincipalType.SERVICE_ACCOUNT, true],
			[AuditPrincipalType.USER, false],
			[undefined, false],
		])('principal type %s gives %s', (principalType, expected) => {
			const log = buildAuditLog({
				attributes: {
					...buildAuditLog().attributes,
					'signoz.principal.type': principalType,
				},
			});

			expect(isServiceAccount(log, false)).toBe(expected);
		});
	});

	describe('asLogRow with getLogFieldValue', () => {
		it.each([
			['signoz.principal.email', 'alice@acme.com'],
			['event_name', 'signoz.audit.create'],
			['signoz.resource.kind', 'dashboard'],
			['signoz.resource.id', 'dash-001-abcdef-123456'],
			['signoz.audit.outcome', AuditOutcome.SUCCESS],
		])('resolves %s', (fieldName, expected) => {
			expect(getLogFieldValue(asLogRow(buildAuditLog()), fieldName, false)).toBe(
				expected,
			);
		});

		it('returns undefined when the log does not carry the value', () => {
			const log = buildAuditLog({
				resource: { 'service.name': 'signoz' },
			});

			expect(
				getLogFieldValue(asLogRow(log), 'signoz.resource.id', false),
			).toBeUndefined();
		});
	});

	describe('getAuditFieldDisplay', () => {
		it.each([
			['signoz.principal.email', 'alice@acme.com'],
			['signoz.resource.kind', 'dashboard'],
			['event_name', 'signoz.audit.create'],
			['scope.name', 'signoz.audit'],
			['scope.version', '1'],
		])('shows %s', (fieldName, expected) => {
			expect(getAuditFieldDisplay(buildAuditLog(), fieldName, false)).toBe(
				expected,
			);
		});

		it('stringifies a number', () => {
			const log = buildAuditLog({
				attributes: {
					...buildAuditLog().attributes,
					'http.response.status_code': 403,
				},
			});

			expect(getAuditFieldDisplay(log, 'http.response.status_code', false)).toBe(
				'403',
			);
		});

		it('shows the empty marker for a field the log does not carry', () => {
			expect(getAuditFieldDisplay(buildAuditLog(), 'missing.field', false)).toBe(
				EMPTY_VALUE,
			);
		});

		it('shows the empty marker for an empty string', () => {
			const log = buildAuditLog({ event_name: '' });

			expect(getAuditFieldDisplay(log, 'event_name', false)).toBe(EMPTY_VALUE);
		});

		it('reads a nested body key only when the JSON body is enabled', () => {
			const log = buildAuditLog({ body: { request: { method: 'POST' } } });

			expect(getAuditFieldDisplay(log, 'request.method', true)).toBe('POST');
			expect(getAuditFieldDisplay(log, 'request.method', false)).toBe(EMPTY_VALUE);
		});
	});

	describe('getColumnHeader', () => {
		it.each([
			['timestamp', 'Timestamp'],
			['event_name', 'Event Name'],
			['signoz.principal.email', 'Signoz Principal Email'],
			['signoz.audit.action_category', 'Signoz Audit Action Category'],
			['http.response.status_code', 'Http Response Status Code'],
			['a..b__c.', 'A B C'],
		])('%s becomes %s', (fieldName, expected) => {
			expect(getColumnHeader(fieldName)).toBe(expected);
		});
	});

	describe('getRowHoverColor', () => {
		const failure = buildAuditLog({
			severity_text: 'ERROR',
			severity_number: 17,
		});

		it('colors an info row blue in dark mode', () => {
			expect(getRowHoverColor(true, buildAuditLog())).toBe(
				`${Color.BG_ROBIN_500}40`,
			);
		});

		it('colors an error row red in dark mode', () => {
			expect(getRowHoverColor(true, failure)).toBe(`${Color.BG_CHERRY_500}40`);
		});

		it('colors an info row blue in light mode', () => {
			expect(getRowHoverColor(false, buildAuditLog())).toBe(Color.BG_ROBIN_100);
		});

		it('colors an error row red in light mode', () => {
			expect(getRowHoverColor(false, failure)).toBe(Color.BG_CHERRY_100);
		});
	});
});
