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

const renderSelect = (
	value: string[] = [],
	onChange?: (values: string[]) => void,
): void => {
	render(
		<TooltipProvider delay={0}>
			<AuthZSelect
				data-testid="picker"
				options={OPTIONS}
				placeholder="Pick channels"
				value={value}
				onChange={onChange}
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
	it('locks the options that cannot be linked, and no others', async () => {
		const user = userEvent.setup();
		renderSelect();
		await openPicker(user);

		await expect(
			screen.findByTestId('option-locked-channel'),
		).resolves.toHaveAttribute('aria-disabled', 'true');
		expect(screen.getByTestId('option-pending')).toHaveAttribute(
			'aria-disabled',
			'true',
		);
		expect(screen.getByTestId('option-open')).not.toHaveAttribute(
			'aria-disabled',
			'true',
		);
	});

	it.each([
		['option-locked-channel', 'locked-channel', DENIAL],
		['option-pending', 'pending', 'Checking permissions'],
	])(
		'names why %s is locked when hovering it',
		async (testId, label, reason) => {
			const user = userEvent.setup();
			renderSelect();
			await openPicker(user);

			await user.hover(within(await screen.findByTestId(testId)).getByText(label));

			await expect(screen.findByText(reason)).resolves.toBeInTheDocument();
		},
	);

	it('shows the denial when hovering a locked tag, truncated like the others', async () => {
		const user = userEvent.setup();
		renderSelect(['locked-channel']);

		await user.hover(screen.getByText('locked...'));

		await expect(screen.findByText(DENIAL)).resolves.toBeInTheDocument();
	});

	it('searches options by label, ignoring case', async () => {
		const user = userEvent.setup();
		renderSelect();

		await openPicker(user);
		await user.type(await screen.findByPlaceholderText('Search...'), 'pagerduty');

		await expect(screen.findByTestId('option-c-9')).resolves.toBeInTheDocument();
		expect(screen.queryByTestId('option-open')).not.toBeInTheDocument();
	});

	it('keeps a locked tag from being removed', async () => {
		const user = userEvent.setup();
		const onChange = jest.fn() as jest.MockedFunction<(values: string[]) => void>;
		renderSelect(['open', 'locked-channel'], onChange);

		expect(
			screen.queryByRole('button', { name: /Remove locked/ }),
		).not.toBeInTheDocument();

		await user.click(screen.getByRole('button', { name: /Remove open/ }));
		expect(onChange).toHaveBeenCalledWith(['locked-channel']);
	});
});
