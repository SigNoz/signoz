import {
	encodedTwice,
	eventBody,
	expect,
	principalFilter,
	rawExpressionParam,
	test,
} from '../../drivers/audit-logs';

test.describe('Audit Logs — copy link', () => {
	test('TC-01 a copied link opens the page on the linked event with its query', async ({
		audit,
		auditSeed,
		browserName,
	}) => {
		test.skip(
			browserName !== 'chromium',
			'clipboard-read is a Chromium-only permission',
		);
		await audit.gotoUntil(auditSeed.email);
		await audit.setFormat('Column');
		await audit.open(audit.rowByBody(eventBody(auditSeed.email, 2)));
		const link = await audit.drawer.copyLink();

		const tab = await audit.openInNewTab(link);

		await audit.searchOf(tab).expectExpression(principalFilter(auditSeed.email));
		const logId = audit.activeLogId(tab);
		await expect(audit.rowById(logId, tab)).toBeVisible();
		await expect(audit.linkedRows(tab)).toHaveCount(1);
		await expect(audit.linkedRows(tab).first()).toContainText(
			eventBody(auditSeed.email, 2),
		);
	});
});

test.describe('Audit Logs — older links', () => {
	test('TC-02 a link encoded twice opens with its filter and an edit encodes it once', async ({
		authedPage: page,
		audit,
		auditSeed,
	}) => {
		const { email } = auditSeed;
		// `+` and `%` are what a wrong number of decodes corrupts.
		const filter = (outcome: string): string =>
			`${principalFilter(email)} AND signoz.audit.outcome = '${outcome}' AND signoz.audit.action_category != 'a+b 100%'`;
		await audit.gotoUntil(email);
		await audit.search.apply(filter('failure'));

		const tab = await audit.openInNewTab(encodedTwice(page.url()));
		const search = audit.searchOf(tab);

		await expect(search.editor()).toHaveText(filter('failure'));
		await expect(audit.rowByBody(eventBody(email, 3), tab)).toBeVisible();
		await expect(audit.rowByBody(eventBody(email, 0), tab)).toHaveCount(0);

		await search.apply(filter('success'));
		expect(() => JSON.parse(rawExpressionParam(tab.url()))).not.toThrow();

		await tab.reload();

		await expect(search.editor()).toHaveText(filter('success'));
		await expect(audit.rowByBody(eventBody(email, 0), tab)).toBeVisible();
		await expect(audit.rowByBody(eventBody(email, 3), tab)).toHaveCount(0);
	});
});
