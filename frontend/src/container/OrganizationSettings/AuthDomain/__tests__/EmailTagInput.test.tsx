import { useState } from 'react';
import { render, screen, userEvent } from 'tests/test-utils';

import EmailTagInput from '../CreateEdit/Providers/components/EmailTagInput';

const PLACEHOLDER = 'Type an email and press Enter';

function Harness({
	onChange,
}: {
	onChange: (emails: string[]) => void;
}): JSX.Element {
	const [emails, setEmails] = useState(['first@acme.example']);
	return (
		<EmailTagInput
			id="groups"
			label="Allowed groups"
			testId="groups"
			value={emails}
			onChange={(next): void => {
				onChange(next);
				setEmails(next);
			}}
		/>
	);
}

async function enter(text: string): Promise<jest.Mock> {
	const user = userEvent.setup({ pointerEventsCheck: 0 });
	const onChange = jest.fn();
	render(<Harness onChange={onChange} />);

	await user.click(screen.getByRole('combobox', { name: /allowed groups/i }));
	await user.click(await screen.findByPlaceholderText(PLACEHOLDER));
	await user.paste(text);
	await user.keyboard('{Enter}');
	return onChange;
}

describe('EmailTagInput', () => {
	it('splits on commas and spaces, and drops repeated emails', async () => {
		const onChange = await enter(
			'second@acme.example, first@acme.example third@acme.example',
		);

		expect(onChange).toHaveBeenCalledTimes(1);
		expect(onChange).toHaveBeenCalledWith([
			'first@acme.example',
			'second@acme.example',
			'third@acme.example',
		]);
	});

	it('names the invalid email and leaves it out', async () => {
		const onChange = await enter('second@acme.example, nobody');

		await expect(
			screen.findByText('"nobody" is not a valid email', {
				selector: '[data-slot="field-row-text"]',
			}),
		).resolves.toBeInTheDocument();
		expect(onChange.mock.calls).toStrictEqual([
			[['first@acme.example', 'second@acme.example']],
		]);
	});
});
