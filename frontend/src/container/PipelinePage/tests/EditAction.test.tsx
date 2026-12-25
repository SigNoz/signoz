import { I18nextProvider } from 'react-i18next';
import { render } from '@testing-library/react';
import EditAction from 'container/PipelinePage/PipelineListsView/TableComponents/TableActions/EditAction';
import i18n from 'ReactI18';
import { TestRouter } from 'tests/router';

describe('PipelinePage container test', () => {
	it('should render EditAction section', () => {
		const { asFragment } = render(
			<TestRouter>
				<I18nextProvider i18n={i18n}>
					<EditAction isPipelineAction editAction={jest.fn()} />
				</I18nextProvider>
			</TestRouter>,
		);
		expect(asFragment()).toMatchSnapshot();
	});
});
