import { fireEvent, render, screen } from 'tests/test-utils';

import CustomSelect from '../CustomSelect';

const options = [
	{ label: 'Production', value: 'production' },
	{ label: 'Staging', value: 'staging' },
];

const openedListbox = (): HTMLElement => {
	const combobox = screen.getByRole('combobox', { hidden: true });
	fireEvent.mouseDown(combobox);
	fireEvent.click(combobox);
	return screen.getByRole('listbox', { hidden: true });
};

describe('NewSelect popup container', () => {
	it('leaves a dialog, which would clip it', () => {
		render(
			<div role="dialog" aria-label="Host" data-testid="host">
				<CustomSelect aria-label="Environment" options={options} />
			</div>,
		);

		expect(screen.getByTestId('host')).not.toContainElement(openedListbox());
	});

	it('stays next to the select elsewhere', () => {
		render(
			<div data-testid="host">
				<CustomSelect aria-label="Environment" options={options} />
			</div>,
		);

		expect(screen.getByTestId('host')).toContainElement(openedListbox());
	});
});
