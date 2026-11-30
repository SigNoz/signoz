import { eventBody, expect, test } from '../../drivers/audit-logs';

test.describe('Audit Logs — details drawer', () => {
	test('TC-04 a row opens the drawer with the event summary', async ({
		audit,
		auditSeed,
	}) => {
		await audit.gotoUntil(auditSeed.email);

		await audit.open(audit.rowByBody(eventBody(auditSeed.email, 0)));

		await expect(audit.drawer.body()).toContainText(
			eventBody(auditSeed.email, 0),
		);
		await expect(audit.drawer.field('principal')).toContainText(auditSeed.email);
		await expect(audit.drawer.field('outcome')).toContainText('success');
		await expect(audit.drawer.field('resource')).toContainText('dashboard');
		await expect(audit.drawer.field('resource-id')).toContainText(
			`${auditSeed.email}-dash-0`,
		);
	});

	test('TC-05 a failed event shows its outcome', async ({
		audit,
		auditSeed,
	}) => {
		await audit.gotoUntil(auditSeed.email);

		await audit.open(audit.rowByBody(eventBody(auditSeed.email, 3)));

		await expect(audit.drawer.field('outcome')).toContainText('failure');
	});

	test('TC-06 next and previous step through the events', async ({
		audit,
		auditSeed,
	}) => {
		await audit.gotoUntil(auditSeed.email);
		await audit.open(audit.rowByBody(eventBody(auditSeed.email, 0)));
		await expect(audit.drawer.prev()).toHaveAttribute('aria-disabled', 'true');

		await audit.drawer.next().click();

		await expect(audit.drawer.body()).toContainText(
			eventBody(auditSeed.email, 1),
		);
		await audit.drawer.prev().click();
		await expect(audit.drawer.body()).toContainText(
			eventBody(auditSeed.email, 0),
		);
	});

	test('TC-07 the arrow keys step through the events', async ({
		audit,
		auditSeed,
		authedPage,
	}) => {
		await audit.gotoUntil(auditSeed.email);
		await audit.open(audit.rowByBody(eventBody(auditSeed.email, 0)));

		await authedPage.keyboard.press('ArrowDown');

		await expect(audit.drawer.body()).toContainText(
			eventBody(auditSeed.email, 1),
		);
	});
});
