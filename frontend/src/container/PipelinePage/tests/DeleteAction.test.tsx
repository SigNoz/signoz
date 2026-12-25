import { I18nextProvider } from 'react-i18next';
import { render } from '@testing-library/react';
import DeleteAction from 'container/PipelinePage/PipelineListsView/TableComponents/TableActions/DeleteAction';
import i18n from 'ReactI18';
import { TestRouter } from 'tests/router';

describe('PipelinePage container test', () => {
	it('should render DeleteAction section', () => {
		const { asFragment } = render(
			<TestRouter>
				<I18nextProvider i18n={i18n}>
					<DeleteAction isPipelineAction deleteAction={jest.fn()} />
				</I18nextProvider>
			</TestRouter>,
		);
		expect(asFragment()).toMatchSnapshot();
	});
});
