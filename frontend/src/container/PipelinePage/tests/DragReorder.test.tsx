import { fireEvent } from '@testing-library/react';
import {
	dragRow,
	stackRows,
	tick,
} from 'components/DraggableTableRow/tests/dragRow';
import { PreferenceContextProvider } from 'providers/preferences/context/PreferenceContextProvider';
import { render, screen, userEvent, within } from 'tests/test-utils';
import { PipelineData } from 'types/api/pipeline/def';

import {
	pipelineApiResponseMockData,
	pipelineMockData,
} from '../mocks/pipeline';
import PipelineListsView from '../PipelineListsView';
import PipelineExpandView from '../PipelineListsView/PipelineExpandView';

jest.mock('providers/preferences/sync/usePreferenceSync', () => ({
	usePreferenceSync: (): unknown => ({
		preferences: { columns: [], formatting: {} },
		loading: false,
		error: null,
		updateColumns: jest.fn(),
		updateFormatting: jest.fn(),
	}),
}));

const [first, second] = pipelineMockData.map((pipeline) => pipeline.name);

function renderList(): void {
	render(
		<PreferenceContextProvider>
			<PipelineListsView
				setActionType={jest.fn()}
				isActionMode="editing-mode"
				setActionMode={jest.fn()}
				pipelineData={pipelineApiResponseMockData}
				isActionType=""
				refetchPipelineLists={jest.fn()}
			/>
		</PreferenceContextProvider>,
	);
}

const pipelineRows = (): HTMLElement[] => screen.getAllByTestId('pipeline-row');

const processorRow = (name: string): HTMLElement =>
	within(screen.getByTestId('pipeline-expand-view')).getByRole('row', {
		name: new RegExp(name),
	});

function renderExpandView(): {
	handleAlert: jest.Mock;
	setExpandedPipelineData: jest.Mock;
} {
	const handleAlert = jest.fn();
	const setExpandedPipelineData = jest.fn();
	render(
		<PipelineExpandView
			handleAlert={handleAlert}
			setActionType={jest.fn()}
			processorEditAction={jest.fn()}
			isActionMode="editing-mode"
			setShowSaveButton={jest.fn()}
			expandedPipelineData={pipelineMockData[0]}
			setExpandedPipelineData={setExpandedPipelineData}
			prevPipelineData={pipelineMockData}
		/>,
	);
	return { handleAlert, setExpandedPipelineData };
}

const processorNames = ({ config }: PipelineData): string[] =>
	(config ?? []).map(({ name }) => name);

describe('Pipelines drag reorder', () => {
	it('reorders pipelines after confirming the drop', async () => {
		const user = userEvent.setup();
		renderList();
		const [source, target] = pipelineRows();

		await dragRow(source, target);

		await expect(
			screen.findByText('reorder_pipeline_description'),
		).resolves.toBeInTheDocument();
		expect(pipelineRows()[0]).toHaveTextContent(first);

		await user.click(screen.getByTestId('pipeline-alert-confirm'));

		expect(pipelineRows()[0]).toHaveTextContent(second);
		expect(pipelineRows()[1]).toHaveTextContent(first);
	});

	it('asks nothing when a pipeline is dropped on itself', async () => {
		renderList();

		await dragRow(pipelineRows()[0], pipelineRows()[0]);

		expect(
			screen.queryByText('reorder_pipeline_description'),
		).not.toBeInTheDocument();
	});

	it('reorders processors inside their pipeline only', async () => {
		const user = userEvent.setup();
		renderList();
		await user.click(screen.getAllByTestId('pipeline-row-expand')[0]);
		const expanded = within(screen.getByTestId('pipeline-expand-view'));

		await dragRow(
			processorRow('grok use common asd'),
			processorRow('rename auth'),
		);

		await expect(
			screen.findByText('reorder_processor_description'),
		).resolves.toBeInTheDocument();
		expect(
			screen.queryByText('reorder_pipeline_description'),
		).not.toBeInTheDocument();

		await user.click(screen.getByTestId('pipeline-alert-confirm'));

		expect(expanded.getAllByTestId('pipeline-delete-action')).toHaveLength(3);
		expect(
			expanded
				.getByText('rename auth')
				.compareDocumentPosition(expanded.getByText('grok use common asd')),
		).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
	});

	it('moves a processor from the dragged index to the dropped one', async () => {
		const { handleAlert, setExpandedPipelineData } = renderExpandView();
		const [a, b, c] = processorNames(pipelineMockData[0]);

		await dragRow(processorRow(c), processorRow(a));
		handleAlert.mock.calls[0][0].onOk();

		expect(
			processorNames(setExpandedPipelineData.mock.calls[0][0]),
		).toStrictEqual([c, a, b]);
	});

	it('asks nothing when a processor is dropped on itself', async () => {
		const { handleAlert } = renderExpandView();

		await dragRow(processorRow('rename auth'), processorRow('rename auth'));

		expect(handleAlert).not.toHaveBeenCalled();
	});

	it('reorders with the keyboard from the drag handle', async () => {
		renderList();
		const [source] = pipelineRows();
		const handle = within(source).getByRole('button', { name: 'Reorder' });
		stackRows(source);

		handle.focus();
		fireEvent.keyDown(handle, { code: 'Space' });
		await tick();
		fireEvent.keyDown(document, { code: 'ArrowDown' });
		await tick();
		fireEvent.keyDown(document, { code: 'Space' });
		await tick();

		await expect(
			screen.findByText('reorder_pipeline_description'),
		).resolves.toBeInTheDocument();
		expect(source).not.toHaveAttribute('tabindex');
	});
});
