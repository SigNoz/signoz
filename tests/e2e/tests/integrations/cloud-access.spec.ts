import {
	createGrantedUser,
	expect,
	grantAll,
	test,
} from '../../drivers/integrations';

// What a custom role sees on a cloud provider page, against the real authz
// store. Each denied state is covered in jest and the Cloud Account Authz
// stories; this checks the route, the side nav and the page's checks agree with
// the backend for a role the presets cannot stand in for.

test.describe('Cloud integrations access', () => {
	test('TC-01 a role with list and read sees the account while every write is locked', async ({
		settings,
		authFlows,
		guestCloud,
		awsAccount,
	}, testInfo) => {
		const member = await createGrantedUser(
			settings,
			testInfo.workerIndex,
			'cloud-read',
			[
				grantAll('list', 'cloud-integration'),
				grantAll('read', 'cloud-integration'),
			],
		);
		try {
			await authFlows.login(member.user);
			const aws = guestCloud('aws');
			await expect(aws.integrationsNavItem()).toHaveCount(1);

			await aws.goto(awsAccount.id);
			await expect(aws.deniedCallout()).toHaveCount(0);
			await expect(aws.addAccountButton()).toHaveAttribute(
				'data-denied-permissions',
				/create.*cloud-integration/,
			);

			await aws.service('rds').click();
			await aws.metricsSwitch().click();
			await expect(aws.saveButton()).toHaveAttribute(
				'data-denied-permissions',
				/update.*cloud-integration/,
			);

			await aws.editAccount();
			await expect(aws.disconnectButton()).toHaveAttribute(
				'data-denied-permissions',
				/delete.*cloud-integration/,
			);
			await aws.aws.toggleRegion('eu-west-1');
			await expect(aws.updateAccountButton()).toHaveAttribute(
				'data-denied-permissions',
				/update.*cloud-integration/,
			);
		} finally {
			await member.remove();
		}
	});

	test('TC-02 a role without list sees the denial under the header', async ({
		settings,
		authFlows,
		guestCloud,
	}, testInfo) => {
		const member = await createGrantedUser(
			settings,
			testInfo.workerIndex,
			'cloud-none',
			[grantAll('read', 'dashboard'), grantAll('list', 'dashboard')],
		);
		try {
			await authFlows.login(member.user);
			const aws = guestCloud('aws');

			await aws.goto();
			await expect(aws.deniedCallout()).toContainText('list:cloud-integration');
			await expect(aws.accountSelector()).toHaveCount(0);
		} finally {
			await member.remove();
		}
	});
});
