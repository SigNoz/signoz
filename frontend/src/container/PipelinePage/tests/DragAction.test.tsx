import { I18nextProvider } from 'react-i18next';
import { render } from '@testing-library/react';
import DragAction from 'container/PipelinePage/PipelineListsView/TableComponents/DragAction';
import i18n from 'ReactI18';
import { TestRouter } from 'tests/router';

describe('PipelinePage container test', () => {
	it('should render DragAction section', () => {
		const { asFragment } = render(
			<TestRouter>
				<I18nextProvider i18n={i18n}>
					<DragAction isEnabled onChange={jest.fn()} />
				</I18nextProvider>
			</TestRouter>,
		);
		expect(asFragment()).toMatchSnapshot();
	});
});
