import { TooltipProvider } from '@signozhq/ui/tooltip';
import { render, screen, userEvent, within } from 'tests/test-utils';

import AuthZSelect from './AuthZSelect';
import {
	type LinkAccess,
	LinkAccessState,
} from 'lib/authz/hooks/useLinkPickerAccess/types';

import type { AuthZSelectOption } from './types';

const DENIAL =
	'user/u-1 is not authorized to perform detach:notification-channel:locked';

const option = (
	value: string,
	overrides: Partial<Pick<AuthZSelectOption, 'label'>> & {
		access?: LinkAccess;
	} = {},
): AuthZSelectOption => ({
	...(overrides.access ?? { state: LinkAccessState.Allowed }),
	value,
	label: overrides.label ?? value,
	testId: `option-${value}`,
});

const OPTIONS = [
	option('open'),
	option('c-9', { label: 'PagerDuty' }),
	option('pending', {
		access: { state: LinkAccessState.Pending, reason: 'Checking permissions' },
	}),
	option('locked-channel', {
		access: { state: LinkAccessState.Denied, reason: DENIAL },
	}),
];

const renderSelect = (value: string[] = []): void => {
	render(
		<TooltipProvider delay={0}>
			<AuthZSelect
				data-testid="picker"
				options={OPTIONS}
				value={value}
				maxTagTextLength={6}
			/>
		</TooltipProvider>,
	);
};

const openPicker = async (
	user: ReturnType<typeof userEvent.setup>,
): Promise<void> => {
	await user.click(within(screen.getByTestId('picker')).getByRole('combobox'));
};

describe('AuthZSelect', () => {
	it('names why each locked option is locked, and no reason for the others', async () => {
		const user = userEvent.setup();
		renderSelect();
		await openPicker(user);

		const locked = await screen.findByTestId('option-locked-channel');
		expect(locked).toHaveAttribute('aria-disabled', 'true');
		expect(locked).toHaveAttribute('aria-description', DENIAL);
		expect(screen.getByTestId('option-pending')).toHaveAttribute(
			'aria-description',
			'Checking permissions',
		);
		expect(screen.getByTestId('option-open')).not.toHaveAttribute(
			'aria-description',
		);
	});

	it('shows the denial when hovering a locked option', async () => {
		const user = userEvent.setup();
		renderSelect();
		await openPicker(user);

		await user.hover(
			within(await screen.findByTestId('option-locked-channel')).getByText(
				'locked-channel',
			),
		);

		await expect(screen.findByText(DENIAL)).resolves.toBeInTheDocument();
	});

	it('shows the denial when hovering a locked tag, truncated like the others', async () => {
		const user = userEvent.setup();
		renderSelect(['locked-channel']);

		await user.hover(screen.getByText('locked...'));

		await expect(screen.findByText(DENIAL)).resolves.toBeInTheDocument();
	});

	it('searches options by label, ignoring case', async () => {
		const user = userEvent.setup();
		renderSelect();

		await user.type(
			within(screen.getByTestId('picker')).getByRole('combobox'),
			'pagerduty',
		);

		await expect(screen.findByTestId('option-c-9')).resolves.toBeInTheDocument();
		expect(screen.queryByTestId('option-open')).not.toBeInTheDocument();
	});
});
