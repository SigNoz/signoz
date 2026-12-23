import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	within,
} from 'tests/test-utils';

import TemplateHelpSidebar from '../TemplateHelpSidebar';
import { EXAMPLE_TEMPLATES } from '../templateHelp';

describe('TemplateHelpSidebar', () => {
	it('covers variables, conditions, loops, functions and time formatting', () => {
		render(<TemplateHelpSidebar onInsertExample={jest.fn()} disabled={false} />);

		expect(
			within(screen.getByTestId('template-help-loops')).getByText(
				'{{ range $key, $value := $labels }}…{{ end }}',
			),
		).toBeInTheDocument();
		['variables', 'conditions', 'functions', 'time'].forEach((id) =>
			expect(screen.getByTestId(`template-help-${id}`)).toBeInTheDocument(),
		);
	});

	it('hands the picked example to onInsertExample', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onInsertExample = jest.fn();
		render(
			<TemplateHelpSidebar onInsertExample={onInsertExample} disabled={false} />,
		);

		await user.click(screen.getByTestId('template-add-example'));
		await user.click(await screen.findByTestId('template-example-labels-table'));

		expect(onInsertExample).toHaveBeenCalledWith(
			EXAMPLE_TEMPLATES.find((example) => example.id === 'labels-table'),
		);
	});
});
