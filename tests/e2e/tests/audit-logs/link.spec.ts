import {
	eventBody,
	expect,
	principalFilter,
	test,
} from '../../drivers/audit-logs';

test.describe('Audit Logs — copy link', () => {
	test('TC-08 a copied link opens the page on the linked event', async ({
		audit,
		auditSeed,
	}) => {
		await audit.gotoUntil(auditSeed.email);
		await audit.open(audit.rowByBody(eventBody(auditSeed.email, 2)));
		const link = await audit.drawer.copyLink();

		const tab = await audit.openInNewTab(link);

		const logId = audit.activeLogId(tab);
		await expect(audit.rowById(logId, tab)).toBeVisible();
		await expect(audit.linkedRows(tab)).toHaveCount(1);
		await expect(audit.linkedRows(tab).first()).toContainText(
			eventBody(auditSeed.email, 2),
		);
	});

	test('TC-09 the copied link keeps the query', async ({ audit, auditSeed }) => {
		await audit.gotoUntil(auditSeed.email);
		await audit.open(audit.rowByBody(eventBody(auditSeed.email, 0)));

		const link = await audit.drawer.copyLink();

		const tab = await audit.openInNewTab(link);
		await audit.searchOf(tab).expectExpression(principalFilter(auditSeed.email));
		await expect(
			audit.rowByBody(eventBody(auditSeed.email, 0), tab),
		).toBeVisible();
	});
});
