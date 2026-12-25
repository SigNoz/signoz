import { I18nextProvider } from 'react-i18next';
import { render } from '@testing-library/react';
import { pipelineMockData } from 'container/PipelinePage/mocks/pipeline';
import TableExpandIcon from 'container/PipelinePage/PipelineListsView/TableComponents/TableExpandIcon';
import i18n from 'ReactI18';
import { TestRouter } from 'tests/router';

describe('PipelinePage container test', () => {
	it('should render TableExpandIcon section', () => {
		const { asFragment } = render(
			<TestRouter>
				<I18nextProvider i18n={i18n}>
					<TableExpandIcon
						expanded
						onExpand={jest.fn()}
						record={pipelineMockData[0]}
					/>
				</I18nextProvider>
			</TestRouter>,
		);
		expect(asFragment()).toMatchSnapshot();
	});
});
