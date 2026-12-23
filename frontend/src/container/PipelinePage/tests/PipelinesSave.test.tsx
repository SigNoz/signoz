import { server } from 'mocks-server/server';
import { rest } from 'msw';
import {
	fireEvent,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';
import { Pipeline, PipelineData } from 'types/api/pipeline/def';

import PipelinePageLayout from '../Layouts/Pipeline';
import { pipelineApiResponseMockData } from '../mocks/pipeline';

const CONFIRM_TEST_ID = 'pipeline-alert-confirm';

function renderPage(): { save: () => Promise<PipelineData[]> } {
	const bodies: { pipelines: PipelineData[] }[] = [];
	server.use(
		rest.post('*/logs/pipelines', async (req, res, ctx) => {
			bodies.push(await req.json());
			return res(ctx.json({ status: 'success', data: { pipelines: [] } }));
		}),
	);
	const pipelineData: Pipeline = JSON.parse(
		JSON.stringify(pipelineApiResponseMockData),
	);
	render(
		<PipelinePageLayout
			refetchPipelineLists={jest.fn()}
			pipelineData={pipelineData}
		/>,
	);

	return {
		save: async (): Promise<PipelineData[]> => {
			await userEvent.click(await screen.findByText('save_configuration'));
			await waitFor(() => expect(bodies).toHaveLength(1));
			return bodies[0].pipelines;
		},
	};
}

const [first, second] = pipelineApiResponseMockData.pipelines.map(
	({ id: _id, ...rest }) => rest,
);

describe('pipelines sent to the API', () => {
	it('changes only the edited fields of a pipeline', async () => {
		const { save } = renderPage();
		await userEvent.click(screen.getByText('enter_edit_mode'));
		await userEvent.click(screen.getAllByTestId('pipeline-edit-action')[0]);
		const name = await screen.findByPlaceholderText('pipeline_name_placeholder');
		await waitFor(() => expect(name).toHaveValue(first.name));
		fireEvent.change(name, { target: { value: 'renamed' } });
		fireEvent.change(
			screen.getByPlaceholderText('pipeline_description_placeholder'),
			{ target: { value: '' } },
		);
		await userEvent.click(screen.getByRole('button', { name: 'update' }));
		await screen.findByText('renamed');

		expect(JSON.stringify(await save())).toBe(
			JSON.stringify([{ ...first, name: 'renamed', description: '' }, second]),
		);
	});

	it('keeps the dialog open without a name', async () => {
		renderPage();
		await userEvent.click(screen.getByText('enter_edit_mode'));
		await userEvent.click(await screen.findByText('add_new_pipeline'));
		await userEvent.click(await screen.findByRole('button', { name: 'create' }));

		await expect(
			screen.findByText('Please enter Name', { ignore: '[aria-live]' }),
		).resolves.toBeInTheDocument();
		expect(
			screen.getByText('Please enter Filter', { ignore: '[aria-live]' }),
		).toBeInTheDocument();
	});

	it('sends the dragged order once the reorder is confirmed', async () => {
		const { save } = renderPage();
		await userEvent.click(screen.getByText('enter_edit_mode'));
		const [source, target] = screen.getAllByTestId('pipeline-row');
		fireEvent.dragStart(source);
		fireEvent.dragEnter(target);
		fireEvent.dragOver(target);
		fireEvent.drop(target);
		fireEvent.dragEnd(source);
		await userEvent.click(await screen.findByTestId(CONFIRM_TEST_ID));

		await expect(save()).resolves.toStrictEqual([
			{ ...second, orderId: 1 },
			{ ...first, orderId: 2 },
		]);
	});

	it('leaves the order alone when the reorder is cancelled', async () => {
		renderPage();
		await userEvent.click(screen.getByText('enter_edit_mode'));
		const [source, target] = screen.getAllByTestId('pipeline-row');
		fireEvent.dragStart(source);
		fireEvent.dragEnter(target);
		fireEvent.dragOver(target);
		fireEvent.drop(target);
		fireEvent.dragEnd(source);
		await screen.findByTestId(CONFIRM_TEST_ID);
		const cancels = screen.getAllByText('cancel');
		await userEvent.click(cancels[cancels.length - 1]);

		await waitFor(() =>
			expect(screen.queryByText('reorder_pipeline')).not.toBeInTheDocument(),
		);
		const [row] = screen.getAllByTestId('pipeline-row');
		expect(row).toHaveTextContent(first.name);
		expect(screen.queryByText('save_configuration')).not.toBeInTheDocument();
	});
});
