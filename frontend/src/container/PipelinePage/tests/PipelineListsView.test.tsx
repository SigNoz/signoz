import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { ENVIRONMENT } from 'constants/env';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import { PreferenceContextProvider } from 'providers/preferences/context/PreferenceContextProvider';
import { render, screen, userEvent, within } from 'tests/test-utils';

import { pipelineApiResponseMockData } from '../mocks/pipeline';
import AddNewPipeline from '../PipelineListsView/AddNewPipeline';
import { PipelineFormValues } from '../PipelineListsView/AddNewPipeline/types';
import PipelineListsView from '../PipelineListsView';

// Mock useUrlQuery hook
const mockUrlQuery = {
	get: jest.fn(),
	set: jest.fn(),
	toString: jest.fn(() => ''),
};

jest.mock('hooks/useUrlQuery', () => ({
	__esModule: true,
	default: jest.fn(() => mockUrlQuery),
}));

const samplePipelinePreviewResponse = {
	isLoading: false,
	logs: [
		{
			attributes_bool: {},
			attributes_float64: {},
			attributes_int64: {},
			attributes_string: {
				container_id: 'debian',
				container_name: 'hotrod',
			},
			body:
				'2024-05-01T05:50:57.527Z\tINFO\tfrontend/best_eta.go:106\tDispatch successful\t{"service": "frontend", "trace_id": "5e491e5f00fb4e4f", "span_id": "5e491e5f00fb4e4f", "driver": "T789737C", "eta": "2m0s"}',
			id: '2ffhWqb7Jrb961dX07XWL7aOKtK',
			resources_string: {},
			severity_number: 0,
			severity_text: '',
			span_id: '',
			trace_flags: 0,
			trace_id: '',
			timestamp: '2024-05-01T05:50:57Z',
		},
	],
	isError: false,
};

jest.mock(
	'container/PipelinePage/PipelineListsView/Preview/hooks/useSampleLogs',
	() => ({
		__esModule: true,
		default: jest.fn().mockImplementation(() => ({
			logs: samplePipelinePreviewResponse.logs,
			isLoading: samplePipelinePreviewResponse.isLoading,
			isError: samplePipelinePreviewResponse.isError,
		})),
	}),
);

// Mock usePreferenceSync
jest.mock('providers/preferences/sync/usePreferenceSync', () => ({
	usePreferenceSync: (): any => ({
		preferences: {
			columns: [],
			formatting: {
				maxLines: 1,
				format: 'table',
				fontSize: 'small',
				version: 1,
			},
		},
		loading: false,
		error: null,
		updateColumns: jest.fn(),
		updateFormatting: jest.fn(),
	}),
}));

function EditablePipelineList(): JSX.Element {
	const [actionType, setActionType] = useState<string>();
	return (
		<PipelineListsView
			setActionType={setActionType}
			isActionMode="editing-mode"
			setActionMode={jest.fn()}
			pipelineData={pipelineApiResponseMockData}
			isActionType={String(actionType)}
			refetchPipelineLists={jest.fn()}
		/>
	);
}

function EditPipelineForm(): JSX.Element {
	const form = useForm<PipelineFormValues>();
	return (
		<AddNewPipeline
			form={form}
			isActionType="edit-pipeline"
			setActionType={jest.fn()}
			selectedPipelineData={pipelineApiResponseMockData.pipelines[0]}
			setShowSaveButton={jest.fn()}
			setCurrPipelineData={jest.fn()}
			currPipelineData={pipelineApiResponseMockData.pipelines}
		/>
	);
}

const BASE_URL = ENVIRONMENT.baseURL;
const fieldKeysURL = `${BASE_URL}/api/v1/fields/keys`;

describe('PipelinePage container test', () => {
	beforeAll(() => {
		server.listen();
	});
	afterEach(() => {
		server.resetHandlers();
		jest.clearAllMocks();
	});
	afterAll(() => {
		server.close();
	});
	it('should render PipelineListsView section', () => {
		const { getByText } = render(
			<PreferenceContextProvider>
				<PipelineListsView
					setActionType={jest.fn()}
					isActionMode="viewing-mode"
					setActionMode={jest.fn()}
					pipelineData={pipelineApiResponseMockData}
					isActionType=""
					refetchPipelineLists={jest.fn()}
				/>
			</PreferenceContextProvider>,
		);

		// table headers assertions
		['Pipeline Name', 'Filters', 'Last Edited', 'Edited By', 'Actions'].forEach(
			(text) => expect(getByText(text)).toBeInTheDocument(),
		);

		// content assertion
		expect(screen.getAllByTestId('pipeline-row')).toHaveLength(2);

		expect(getByText('Apache common parser')).toBeInTheDocument();
		expect(getByText('source = nginx')).toBeInTheDocument();

		expect(getByText('Moving pipeline new')).toBeInTheDocument();
		expect(getByText('method = POST')).toBeInTheDocument();
	});

	it('should render expanded content and edit mode correctly', async () => {
		const user = userEvent.setup();
		const { getByText } = render(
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

		// content assertion
		expect(screen.getAllByTestId('pipeline-edit-action')).toHaveLength(2);
		expect(getByText('add_new_pipeline')).toBeInTheDocument();

		// expand action
		const expandIcon = screen.getAllByTestId('pipeline-row-expand');
		expect(expandIcon).toHaveLength(2);

		await user.click(expandIcon[0]);

		// assert expanded view
		expect(screen.getByTestId('pipeline-row-collapse')).toBeInTheDocument();
		expect(getByText('add_new_processor')).toBeInTheDocument();
		expect(getByText('grok use common asd')).toBeInTheDocument();
		expect(getByText('rename auth')).toBeInTheDocument();
	});

	it('should be able to perform actions and edit on expanded view content', async () => {
		const user = userEvent.setup();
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

		// content assertion
		expect(screen.getAllByTestId('pipeline-edit-action')).toHaveLength(2);

		// expand action
		const expandIcon = screen.getAllByTestId('pipeline-row-expand');
		expect(expandIcon).toHaveLength(2);
		await user.click(expandIcon[0]);

		const [switchToggle] = within(
			screen.getByTestId('pipeline-expand-view'),
		).getAllByTestId('pipeline-enabled-switch');

		expect(switchToggle).toBeChecked();
		await user.click(switchToggle);
		expect(switchToggle).not.toBeChecked();

		const deleteBtns = within(
			screen.getByTestId('pipeline-expand-view'),
		).getAllByTestId('pipeline-delete-action');

		expect(deleteBtns).toHaveLength(3);

		// delete pipeline
		await user.click(deleteBtns[0]);

		await user.click(await screen.findByTestId('pipeline-alert-confirm'));

		expect(
			within(screen.getByTestId('pipeline-expand-view')).getAllByTestId(
				'pipeline-delete-action',
			),
		).toHaveLength(2);
	});

	it('should be able to toggle and delete pipeline', async () => {
		const user = userEvent.setup();
		const { getByText } = render(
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

		const addNewPipelineBtn = getByText('add_new_pipeline');
		expect(addNewPipelineBtn).toBeInTheDocument();

		const switchToggle = screen.getAllByTestId('pipeline-enabled-switch');

		expect(switchToggle[0]).not.toBeChecked();
		await user.click(switchToggle[0]);
		expect(switchToggle[0]).toBeChecked();

		// view pipeline
		const viewBtn = screen.getAllByTestId('pipeline-preview-action');
		await user.click(viewBtn[0]);

		const viewPipelineModal = screen.getByTestId('pipeline-preview-modal');

		await expect(
			within(viewPipelineModal).findByTestId('pipeline-simulate-processing'),
		).resolves.toHaveTextContent('Simulate Processing');

		await user.click(
			within(viewPipelineModal).getByRole('button', { name: 'Close' }),
		);

		const deleteBtns = screen.getAllByTestId('pipeline-delete-action');

		// delete pipeline
		await user.click(deleteBtns[0]);

		const confirmDelete = await screen.findByTestId('pipeline-alert-confirm');
		expect(
			screen.getByText('delete_pipeline : Apache common parser?'),
		).toBeInTheDocument();

		await user.click(confirmDelete);

		expect(screen.getAllByTestId('pipeline-delete-action')).toHaveLength(1);

		const saveBtn = getByText('save_configuration');
		expect(saveBtn).toBeInTheDocument();
		await user.click(saveBtn);
	});

	it('should have populated form fields when edit pipeline is clicked', async () => {
		const user = userEvent.setup();
		render(
			<PreferenceContextProvider>
				<EditablePipelineList />
			</PreferenceContextProvider>,
		);

		const editBtn = screen.getAllByTestId('pipeline-edit-action');
		expect(editBtn).toHaveLength(2);
		// click on edit btn
		await user.click(editBtn[0]);

		// to have length 2
		expect(screen.queryAllByText('source = nginx')).toHaveLength(2);
	});

	it('should suggest attribute keys in the filter of the pipeline form', async () => {
		const user = userEvent.setup();
		server.use(
			rest.get(fieldKeysURL, (_req, res, ctx) =>
				res(
					ctx.status(200),
					ctx.json({
						status: 'success',
						data: {
							complete: true,
							keys: {
								otelServiceName: [
									{
										name: 'otelServiceName',
										fieldContext: 'attribute',
										fieldDataType: 'string',
									},
								],
								'service.name': [
									{
										name: 'service.name',
										fieldContext: 'resource',
										fieldDataType: 'string',
									},
									{
										name: 'service.name',
										fieldContext: 'attribute',
										fieldDataType: 'string',
									},
								],
								'service.instance.id': [
									{
										name: 'service.instance.id',
										fieldContext: 'resource',
										fieldDataType: 'string',
									},
								],
							},
						},
					}),
				),
			),
		);
		render(<EditPipelineForm />);

		// Open Filter input to trigger suggestions
		const filterSelect = screen.getByTestId('qb-search-select');
		await user.click(within(filterSelect).getByRole('combobox'));

		await expect(
			screen.findByText('otelServiceName'),
		).resolves.toBeInTheDocument();
		expect(screen.getAllByText('service.name').length).toBeGreaterThanOrEqual(2);
	});
});
