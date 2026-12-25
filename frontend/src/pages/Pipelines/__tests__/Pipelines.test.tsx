import { pipelineApiResponseMockData } from 'container/PipelinePage/mocks/pipeline';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import { render, screen, userEvent } from 'tests/test-utils';

import Pipelines from '..';

describe('Pipelines page', () => {
	it('keeps unsaved edits while Change History is open', async () => {
		server.use(
			rest.get('*/logs/pipelines/latest', (_req, res, ctx) =>
				res(
					ctx.json({
						status: 'success',
						data: { ...pipelineApiResponseMockData, history: [] },
					}),
				),
			),
		);
		render(<Pipelines />);

		await userEvent.click(await screen.findByText('enter_edit_mode'));
		await userEvent.click(screen.getAllByTestId('pipeline-enabled-switch')[0]);
		expect(screen.getByText('save_configuration')).toBeInTheDocument();

		await userEvent.click(screen.getByRole('tab', { name: 'Change History' }));
		expect(
			screen.getByRole('tabpanel', { name: 'Change History' }),
		).toBeInTheDocument();
		expect(screen.queryByText('save_configuration')).not.toBeInTheDocument();

		await userEvent.click(screen.getByRole('tab', { name: 'Pipelines' }));
		expect(screen.getByText('save_configuration')).toBeInTheDocument();
		expect(screen.getAllByTestId('pipeline-enabled-switch')[0]).toBeChecked();
	});
});
