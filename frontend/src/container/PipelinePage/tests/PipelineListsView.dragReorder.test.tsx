import {
	fireEvent,
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';
import { Pipeline } from 'types/api/pipeline/def';

import {
	pipelineApiResponseMockData,
	pipelineMockData,
} from '../mocks/pipeline';
import PipelineListsView from '../PipelineListsView';

const [first, second] = pipelineMockData;

const threePipelines: Pipeline = {
	...pipelineApiResponseMockData,
	pipelines: [
		{ ...first, name: 'pipeline A' },
		{ ...second, name: 'pipeline B' },
		{ ...second, id: 'pipeline-c', orderId: 3, name: 'pipeline C' },
	],
};

const windowErrors: string[] = [];
const recordError = (event: ErrorEvent): void => {
	windowErrors.push(event.message);
};

function renderEditMode(): void {
	render(
		<PipelineListsView
			setActionType={jest.fn()}
			isActionMode="editing-mode"
			setActionMode={jest.fn()}
			pipelineData={threePipelines}
			isActionType=""
			refetchPipelineLists={jest.fn()}
		/>,
	);
}

function drag(source: HTMLElement, target: HTMLElement): { started: boolean } {
	const dataTransfer = {
		types: [],
		setData: jest.fn(),
		setDragImage: jest.fn(),
	};
	const started = fireEvent.dragStart(source, { dataTransfer });
	// A browser fires no further drag events once dragstart is prevented.
	if (!started) {
		return { started };
	}
	fireEvent.dragEnter(target, { dataTransfer });
	fireEvent.dragOver(target, { dataTransfer });
	fireEvent.drop(target, { dataTransfer });
	fireEvent.dragEnd(source, { dataTransfer });
	return { started };
}

function getRowTexts(testId: string): (string | null)[] {
	return screen.getAllByTestId(testId).map((row) => row.textContent);
}

describe('PipelineListsView drag to reorder', () => {
	beforeEach(() => {
		windowErrors.length = 0;
		window.addEventListener('error', recordError);
	});

	afterEach(() => {
		window.removeEventListener('error', recordError);
	});

	it('does not let the Add Processor button drag the expanded row', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderEditMode();
		await user.click(screen.getAllByTestId('pipeline-row-expand')[0]);

		const { started } = drag(
			screen.getByTestId('add-new-processor'),
			screen.getAllByTestId('pipeline-row')[1],
		);

		expect(started).toBe(false);
		expect(windowErrors).toStrictEqual([]);
		expect(screen.queryByTestId('pipeline-alert-ok')).not.toBeInTheDocument();
	});

	it.each([0, 2])(
		'ignores processor %i dropped on a pipeline row',
		async (processorIndex) => {
			const user = userEvent.setup(NO_DELAY_USER_EVENT);
			renderEditMode();
			await user.click(screen.getAllByTestId('pipeline-row-expand')[0]);

			const { started } = drag(
				screen.getAllByTestId('processor-row')[processorIndex],
				screen.getAllByTestId('pipeline-row')[1],
			);

			expect(started).toBe(true);
			expect(windowErrors).toStrictEqual([]);
			expect(screen.queryByTestId('pipeline-alert-ok')).not.toBeInTheDocument();
		},
	);

	it('ignores a pipeline dropped on a processor row', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderEditMode();
		await user.click(screen.getAllByTestId('pipeline-row-expand')[0]);

		const { started } = drag(
			screen.getAllByTestId('pipeline-row')[1],
			screen.getAllByTestId('processor-row')[0],
		);

		expect(started).toBe(true);
		expect(screen.queryByTestId('pipeline-alert-ok')).not.toBeInTheDocument();
	});

	it('reorders pipelines once confirmed', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderEditMode();

		const rows = screen.getAllByTestId('pipeline-row');
		drag(rows[0], rows[2]);
		await user.click(await screen.findByTestId('pipeline-alert-ok'));

		expect(getRowTexts('pipeline-row')).toStrictEqual([
			expect.stringMatching(/^1pipeline B/),
			expect.stringMatching(/^2pipeline C/),
			expect.stringMatching(/^3pipeline A/),
		]);
	});

	it('reorders the dragged pipeline after an earlier reorder was confirmed', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderEditMode();

		const rows = screen.getAllByTestId('pipeline-row');
		drag(rows[0], rows[2]);
		await user.click(await screen.findByTestId('pipeline-alert-ok'));
		await waitFor(() =>
			expect(screen.queryByTestId('pipeline-alert-ok')).not.toBeInTheDocument(),
		);

		const rowsAfterReorder = screen.getAllByTestId('pipeline-row');
		drag(rowsAfterReorder[0], rowsAfterReorder[2]);
		await user.click(await screen.findByTestId('pipeline-alert-ok'));

		expect(getRowTexts('pipeline-row')).toStrictEqual([
			expect.stringMatching(/^1pipeline C/),
			expect.stringMatching(/^2pipeline A/),
			expect.stringMatching(/^3pipeline B/),
		]);
	});

	it('reorders the dragged pipeline after an earlier reorder was cancelled', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderEditMode();

		const rows = screen.getAllByTestId('pipeline-row');
		drag(rows[0], rows[2]);
		await user.click(await screen.findByTestId('pipeline-alert-cancel'));
		await waitFor(() =>
			expect(screen.queryByTestId('pipeline-alert-ok')).not.toBeInTheDocument(),
		);
		expect(getRowTexts('pipeline-row')).toStrictEqual([
			expect.stringMatching(/^1pipeline A/),
			expect.stringMatching(/^2pipeline B/),
			expect.stringMatching(/^3pipeline C/),
		]);

		const rowsAfterCancel = screen.getAllByTestId('pipeline-row');
		drag(rowsAfterCancel[0], rowsAfterCancel[2]);
		await user.click(await screen.findByTestId('pipeline-alert-ok'));

		expect(getRowTexts('pipeline-row')).toStrictEqual([
			expect.stringMatching(/^1pipeline B/),
			expect.stringMatching(/^2pipeline C/),
			expect.stringMatching(/^3pipeline A/),
		]);
	});

	it('reorders processors once confirmed', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderEditMode();
		await user.click(screen.getAllByTestId('pipeline-row-expand')[0]);

		const rows = screen.getAllByTestId('processor-row');
		drag(rows[0], rows[2]);
		await user.click(await screen.findByTestId('pipeline-alert-ok'));

		expect(getRowTexts('processor-row')).toStrictEqual([
			expect.stringMatching(/^1rename auth/),
			expect.stringMatching(/^2json parser/),
			expect.stringMatching(/^3grok use common asd/),
		]);
	});
});
