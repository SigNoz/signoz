import { Color } from '@signozhq/design-tokens';
import { FontSize } from 'container/OptionsMenu/types';

import { AuditOutcome, AuditPrincipalType } from '../AuditLogs.types';
import {
	EMPTY_VALUE,
	getAuditFieldValue,
	getBody,
	getEventName,
	getListMarginTop,
	getOutcome,
	getPrincipalEmail,
	getResourceId,
	getResourceName,
	getRowHoverColor,
	getVerb,
	isServiceAccount,
	truncateId,
} from '../AuditLogs.utils';
import { buildAuditLog } from './auditLogFixture';

describe('AuditLogs.utils', () => {
	describe('field getters', () => {
		it('read the values off the log', () => {
			const log = buildAuditLog();

			expect(getOutcome(log)).toBe(AuditOutcome.SUCCESS);
			expect(getPrincipalEmail(log)).toBe('alice@acme.com');
			expect(getEventName(log)).toBe('signoz.audit.create');
			expect(getResourceName(log)).toBe('dashboard');
			expect(getResourceId(log)).toBe('dash-001-abcdef-123456');
			expect(getVerb(log)).toBe('create');
			expect(getBody(log)).toBe(
				'alice@acme.com (user-001) created dashboard (dash-001)',
			);
		});

		it('fall back to the empty marker when a value is missing', () => {
			const log = buildAuditLog({
				event_name: '',
				body: '',
				attributes: {
					...buildAuditLog().attributes,
					'signoz.principal.email': undefined,
					'signoz.audit.verb': '',
				},
				resource: { attributes: { 'service.name': 'signoz' } },
			});

			expect(getPrincipalEmail(log)).toBe(EMPTY_VALUE);
			expect(getEventName(log)).toBe(EMPTY_VALUE);
			expect(getResourceName(log)).toBe(EMPTY_VALUE);
			expect(getResourceId(log)).toBe(EMPTY_VALUE);
			expect(getVerb(log)).toBe(EMPTY_VALUE);
			expect(getBody(log)).toBe(EMPTY_VALUE);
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

	describe('truncateId', () => {
		it('keeps the first and last four characters of a long id', () => {
			expect(truncateId('abcdefghijklmnop')).toBe('abcd…mnop');
		});

		it('leaves an id of head + tail + 1 characters untouched', () => {
			expect(truncateId('123456789')).toBe('123456789');
		});

		it('truncates an id one character past that boundary', () => {
			expect(truncateId('1234567890')).toBe('1234…7890');
		});

		it('leaves the empty marker untouched', () => {
			expect(truncateId(EMPTY_VALUE)).toBe(EMPTY_VALUE);
		});

		it('honours custom head and tail lengths', () => {
			expect(truncateId('abcdefghijklmnop', 2, 3)).toBe('ab…nop');
		});
	});

	describe('getAuditFieldValue', () => {
		it.each([
			['signoz.principal.email', 'alice@acme.com'],
			['event_name', 'signoz.audit.create'],
			['signoz.resource.kind', 'dashboard'],
			['signoz.resource.id', 'dash-001-abcdef-123456'],
			['signoz.audit.outcome', AuditOutcome.SUCCESS],
		])('resolves %s', (fieldName, expected) => {
			expect(getAuditFieldValue(buildAuditLog(), fieldName)).toBe(expected);
		});

		it('returns undefined for a field it does not map', () => {
			expect(getAuditFieldValue(buildAuditLog(), 'service.name')).toBeUndefined();
		});

		it('returns undefined when the log does not carry the value', () => {
			const log = buildAuditLog({
				resource: { attributes: { 'service.name': 'signoz' } },
			});

			expect(getAuditFieldValue(log, 'signoz.resource.id')).toBeUndefined();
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

	describe('getListMarginTop', () => {
		it.each([
			[FontSize.SMALL, '10px'],
			[FontSize.MEDIUM, '12px'],
			[FontSize.LARGE, '15px'],
		])('returns the margin for %s', (fontSize, expected) => {
			expect(getListMarginTop(fontSize)).toBe(expected);
		});
	});
});
