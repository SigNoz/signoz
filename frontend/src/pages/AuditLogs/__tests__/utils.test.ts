import { Color } from '@signozhq/design-tokens';
import { getLogFieldValue } from 'lib/logs/flatLogData';

import { AuditOutcome, AuditPrincipalType } from '../types';
import {
	asLogRow,
	EMPTY_VALUE,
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

			expect(getOutcome(log)).toBe(AuditOutcome.SUCCESS);
			expect(getPrincipalEmail(log)).toBe('alice@acme.com');
		});

		it('fall back to the empty marker when a value is missing', () => {
			const log = buildAuditLog({
				attributes: {
					...buildAuditLog().attributes,
					'signoz.principal.email': undefined,
				},
			});

			expect(getPrincipalEmail(log)).toBe(EMPTY_VALUE);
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

			expect(isServiceAccount(log)).toBe(expected);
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
