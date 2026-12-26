import { I18nextProvider } from 'react-i18next';
import { render } from '@testing-library/react';
import i18n from 'ReactI18';
import { TestRouter } from 'tests/router';

import { pipelineMockData } from '../mocks/pipeline';
import PipelineActions from '../PipelineListsView/TableComponents/PipelineActions';

describe('PipelinePage container test', () => {
	it('should render PipelineActions section', () => {
		const { asFragment } = render(
			<TestRouter>
				<I18nextProvider i18n={i18n}>
					<PipelineActions
						pipeline={pipelineMockData[0]}
						editAction={jest.fn()}
						deleteAction={jest.fn()}
					/>
				</I18nextProvider>
			</TestRouter>,
		);
		expect(asFragment()).toMatchSnapshot();
	});
});
