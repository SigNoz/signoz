import {
	EVENT_COUNT,
	eventBody,
	expect,
	PAGE_SIZE,
	test,
} from '../../drivers/audit-logs';

test.describe('Audit Logs — explorer', () => {
	test('TC-01 the explorer lists the seeded events', async ({
		audit,
		auditSeed,
		noise,
	}) => {
		await audit.gotoUntil(auditSeed.email);

		await expect(audit.rowByBody(eventBody(auditSeed.email, 0))).toBeVisible();
		await expect(
			audit.rows().filter({ hasNotText: auditSeed.email }),
		).toHaveCount(0);
		expect(noise.errors).toEqual([]);
		expect(noise.failedResponses).toEqual([]);
	});

	test('TC-03 scrolling to the end loads the next page', async ({
		audit,
		auditSeed,
	}) => {
		expect(EVENT_COUNT).toBeGreaterThan(PAGE_SIZE);
		await audit.gotoUntil(auditSeed.email);
		await expect(
			audit.rowByBody(eventBody(auditSeed.email, EVENT_COUNT - 1)),
		).toHaveCount(0);

		await audit.scrollUntil(eventBody(auditSeed.email, EVENT_COUNT - 1));

		await expect(
			audit.rowByBody(eventBody(auditSeed.email, EVENT_COUNT - 1)),
		).toBeVisible();
	});
});
