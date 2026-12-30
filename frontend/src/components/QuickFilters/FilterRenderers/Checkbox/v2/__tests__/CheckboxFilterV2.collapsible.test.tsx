import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import { QuickFiltersSource } from '../../../../types';

import CheckboxFilterV2 from '../CheckboxFilterV2';
import {
	DEFAULT_FILTER,
	DEFAULT_USE_FIELD_APIS,
	mockFieldsValuesAPI,
	setupServer,
} from '../CheckboxFilterV2.testUtils';

setupServer();

function renderNotCollapsible(): void {
	render(
		<CheckboxFilterV2
			filter={{ ...DEFAULT_FILTER, defaultOpen: false }}
			quickFilterSource={QuickFiltersSource.TRACES_EXPLORER}
			useFieldApis={DEFAULT_USE_FIELD_APIS}
			collapsible={false}
		/>,
	);
}

describe('CheckboxFilterV2 - not collapsible', () => {
	beforeEach(() => {
		mockFieldsValuesAPI({ stringValues: ['production', 'staging'] });
	});

	it('loads and shows its values even when the filter defaults to closed', async () => {
		renderNotCollapsible();

		await expect(
			screen.findByTestId('checkbox-value-row-production'),
		).resolves.toHaveTextContent('production');
		expect(screen.getByTestId('checkbox-filter-header')).toHaveAttribute(
			'data-state',
			'open',
		);
	});

	it('shows the search box even when every value fits, and focuses it', async () => {
		renderNotCollapsible();

		await screen.findByTestId('checkbox-value-row-production');

		expect(screen.getByTestId('checkbox-filter-search-field')).toHaveFocus();
	});

	it('stays open when the header is clicked', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderNotCollapsible();

		await screen.findByTestId('checkbox-value-row-production');
		await user.click(screen.getByTestId('checkbox-filter-header'));

		expect(screen.getByTestId('checkbox-filter-header')).toHaveAttribute(
			'data-state',
			'open',
		);
		expect(
			screen.getByTestId('checkbox-value-row-production'),
		).toBeInTheDocument();
	});
});
