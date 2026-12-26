import {
	fireEvent,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';
import { PipelineData, ProcessorData } from 'types/api/pipeline/def';

import { pipelineMockData } from '../mocks/pipeline';
import AddNewProcessor from '../PipelineListsView/AddNewProcessor';

const CONFIG_PATH = '../PipelineListsView/AddNewProcessor/config';

jest.mock('../PipelineListsView/AddNewProcessor/config', () => {
	let defaultType = 'grok_parser';
	return Object.defineProperty(
		{
			...jest.requireActual('../PipelineListsView/AddNewProcessor/config'),
			setDefaultType: (type: string): void => {
				defaultType = type;
			},
		},
		'DEFAULT_PROCESSOR_TYPE',
		{ get: () => defaultType },
	);
});

const pipeline: PipelineData = { ...pipelineMockData[1], config: [] };

interface RenderOptions {
	type: string;
	edit?: ProcessorData;
}

function renderDialog({ type, edit }: RenderOptions): {
	submit: () => Promise<ProcessorData>;
	submitInvalid: () => Promise<void>;
} {
	jest.requireMock(CONFIG_PATH).setDefaultType(type);
	const setExpandedPipelineData = jest.fn<void, [PipelineData]>();
	render(
		<AddNewProcessor
			isActionType={edit ? 'edit-processor' : 'add-processor'}
			setActionType={jest.fn()}
			selectedProcessorData={edit}
			setShowSaveButton={jest.fn()}
			expandedPipelineData={edit ? { ...pipeline, config: [edit] } : pipeline}
			setExpandedPipelineData={setExpandedPipelineData}
		/>,
	);
	const click = (): Promise<void> =>
		userEvent.click(
			screen.getByRole('button', { name: edit ? 'update' : 'create' }),
		);

	return {
		submit: async (): Promise<ProcessorData> => {
			await click();
			await waitFor(() =>
				expect(setExpandedPipelineData).toHaveBeenCalledTimes(1),
			);
			const [saved] = setExpandedPipelineData.mock.calls[0][0].config || [];
			return JSON.parse(JSON.stringify(saved));
		},
		submitInvalid: async (): Promise<void> => {
			await click();
			await waitFor(() =>
				expect(screen.queryAllByText(/^(Please enter|At least)/)).not.toHaveLength(
					0,
				),
			);
			expect(setExpandedPipelineData).not.toHaveBeenCalled();
		},
	};
}

function fill(placeholder: string, value: string): void {
	fireEvent.change(screen.getByPlaceholderText(placeholder), {
		target: { value },
	});
}

async function pick(current: string, option: string): Promise<void> {
	await userEvent.click(screen.getByText(current));
	await userEvent.click(await screen.findByRole('option', { name: option }));
}

const base = {
	id: expect.any(String),
	orderId: 1,
	enabled: true,
	name: 'proc',
};

describe('processor payload on create', () => {
	it.each<[string, Record<string, string>, Record<string, unknown>]>([
		[
			'grok_parser',
			{ processor_pattern_placeholder: '%{COMMONAPACHELOG}' },
			{
				pattern: '%{COMMONAPACHELOG}',
				parse_from: 'body',
				parse_to: 'attributes',
				on_error: 'send',
			},
		],
		[
			'regex_parser',
			{
				processor_regex_placeholder: '(?P<a>.*)',
				processor_parseto_placeholder: '',
			},
			{
				regex: '(?P<a>.*)',
				parse_from: 'body',
				parse_to: '',
				on_error: 'send',
			},
		],
		[
			'json_parser',
			{},
			{ parse_from: 'body', parse_to: 'attributes', enable_flattening: false },
		],
		[
			'trace_parser',
			{ processor_trace_id_placeholder: 'attributes.trace' },
			{
				trace_id: { parse_from: 'attributes.trace' },
				span_id: {},
				trace_flags: {},
			},
		],
		[
			'time_parser',
			{},
			{
				parse_from: 'attributes.timestamp',
				layout_type: 'strptime',
				layout: '%Y-%m-%dT%H:%M:%S.%f%z',
			},
		],
		[
			'severity_parser',
			{ 'Specify comma separated values. Eg: warning, 4xx': 'warning, 4xx' },
			{
				parse_from: 'attributes.logLevel',
				mapping: {
					trace: ['trace'],
					debug: ['debug'],
					info: ['info'],
					warn: ['warning', '4xx'],
					error: ['error'],
					fatal: ['fatal'],
				},
				overwrite_text: true,
			},
		],
		[
			'add',
			{
				processor_field_placeholder: 'attributes.env',
				processor_value_placeholder: 'prod',
			},
			{ field: 'attributes.env', value: 'prod' },
		],
		[
			'remove',
			{ processor_field_placeholder: 'attributes.env' },
			{ field: 'attributes.env' },
		],
		[
			'move',
			{ processor_from_placeholder: 'a', processor_to_placeholder: 'b' },
			{ from: 'a', to: 'b' },
		],
		[
			'copy',
			{ processor_from_placeholder: 'a', processor_to_placeholder: 'b' },
			{ from: 'a', to: 'b' },
		],
	])('%s', async (type, fields, expected) => {
		const { submit } = renderDialog({ type });
		fill('processor_name_placeholder', 'proc');
		Object.entries(fields).forEach(([placeholder, value]) =>
			fill(placeholder, value),
		);

		const saved = await submit();

		expect(JSON.stringify(saved)).toBe(
			JSON.stringify({
				id: saved.id,
				orderId: 1,
				type,
				enabled: true,
				name: 'proc',
				...expected,
			}),
		);
	});

	it('json_parser with flattening, a path prefix and the default mapping', async () => {
		const { submit } = renderDialog({ type: 'json_parser' });
		fill('processor_name_placeholder', 'proc');
		await userEvent.click(screen.getByTestId('enable-flattening-switch'));
		fireEvent.change(await screen.findByTestId('path-prefix-input-field'), {
			target: { value: 'log' },
		});
		await userEvent.click(screen.getAllByRole('switch')[2]);
		await screen.findByText('trace_flags');

		await expect(submit()).resolves.toStrictEqual({
			...base,
			type: 'json_parser',
			parse_from: 'body',
			parse_to: 'attributes',
			enable_flattening: true,
			enable_paths: true,
			path_prefix: 'log',
			mapping: {
				environment: ['service.env', 'environment', 'env'],
				host: ['host', 'hostname', 'host.name'],
				message: ['message', 'msg', 'log'],
				service: ['service', 'appname'],
				severity: ['status', 'severity', 'level'],
				span_id: ['span_id', 'span.id'],
				trace_flags: ['flags'],
				trace_id: ['trace_id', 'trace.id'],
			},
		});
	});

	it('json_parser without paths or mapping', async () => {
		const { submit } = renderDialog({ type: 'json_parser' });
		fill('processor_name_placeholder', 'proc');
		await userEvent.click(screen.getByTestId('enable-flattening-switch'));
		await userEvent.click(await screen.findByTestId('enable-paths-switch'));

		await expect(submit()).resolves.toStrictEqual({
			...base,
			type: 'json_parser',
			parse_from: 'body',
			parse_to: 'attributes',
			enable_flattening: true,
			enable_paths: false,
		});
	});

	it('time_parser with an epoch layout', async () => {
		const { submit } = renderDialog({ type: 'time_parser' });
		fill('processor_name_placeholder', 'proc');
		await pick('strptime Format', 'Unix Epoch');
		await screen.findByText('Epoch Format');
		await pick('seconds', 'milliseconds');

		await expect(submit()).resolves.toStrictEqual({
			...base,
			type: 'time_parser',
			parse_from: 'attributes.timestamp',
			layout_type: 'epoch',
			layout: 'ms',
		});
	});

	it('keeps the values shared with the type picked before', async () => {
		const { submit } = renderDialog({ type: 'grok_parser' });
		fill('processor_name_placeholder', 'proc');
		await pick('Grok', 'Timestamp Parser');
		await screen.findByText('Timestamp Format');

		await expect(submit()).resolves.toStrictEqual({
			...base,
			type: 'time_parser',
			parse_from: 'body',
			layout_type: 'strptime',
			layout: '%Y-%m-%dT%H:%M:%S.%f%z',
		});
	});
});

describe('processor payload on update', () => {
	it('drops what the form does not show and fills the defaults', async () => {
		const { submit } = renderDialog({
			type: 'grok_parser',
			edit: {
				id: 'p1',
				orderId: 4,
				type: 'regex_parser',
				enabled: false,
				output: 'p2',
				name: 'old',
				regex: '.*',
				parse_from: 'attributes.x',
				parse_to: 'attributes.y',
				field: 'unused',
			},
		});
		await waitFor(() =>
			expect(
				screen.getByPlaceholderText('processor_regex_placeholder'),
			).toHaveValue('.*'),
		);
		fill('processor_name_placeholder', 'new');

		await expect(submit()).resolves.toStrictEqual({
			id: 'p1',
			orderId: 4,
			type: 'regex_parser',
			enabled: false,
			output: 'p2',
			name: 'new',
			regex: '.*',
			parse_from: 'attributes.x',
			parse_to: 'attributes.y',
			on_error: 'send',
		});
	});

	it('severity_parser keeps its mapping', async () => {
		const edit = {
			id: 'p1',
			orderId: 1,
			type: 'severity_parser',
			enabled: true,
			name: 'sev',
			parse_from: 'attributes.lvl',
			mapping: {
				trace: ['t'],
				debug: ['d'],
				info: ['i', '3xx'],
				warn: ['w'],
				error: ['e'],
				fatal: ['f'],
			},
			overwrite_text: false,
		};
		const { submit } = renderDialog({ type: 'grok_parser', edit });
		await waitFor(() =>
			expect(
				screen.getByPlaceholderText(
					'Specify comma separated values. Eg: info, 3xx',
				),
			).toHaveValue('i, 3xx'),
		);

		await expect(submit()).resolves.toStrictEqual(edit);
	});

	it('json_parser keeps its flattening settings', async () => {
		const edit = {
			id: 'p1',
			orderId: 1,
			type: 'json_parser',
			enabled: true,
			name: 'json',
			parse_from: 'body',
			parse_to: 'attributes',
			enable_flattening: true,
			enable_paths: true,
			path_prefix: 'pre',
			mapping: { host: ['h1', 'h2'] },
		};
		const { submit } = renderDialog({ type: 'grok_parser', edit });
		await screen.findByText('h2');

		await expect(submit()).resolves.toStrictEqual(edit);
	});
});

describe('processor validation', () => {
	it('asks for every required field on submit', async () => {
		const { submitInvalid } = renderDialog({ type: 'grok_parser' });
		await submitInvalid();

		expect(
			screen
				.getAllByText(/^Please enter/, { ignore: '[aria-live]' })
				.map((el) => el.textContent),
		).toStrictEqual(['Please enter name', 'Please enter pattern']);
	});

	it('asks for one of the trace parser fields', async () => {
		const { submitInvalid } = renderDialog({ type: 'trace_parser' });
		fill('processor_name_placeholder', 'proc');
		await submitInvalid();
		const message = 'At least one of the trace parser fields must be specified.';
		expect(screen.getAllByText(message, { ignore: '[aria-live]' })).toHaveLength(
			3,
		);

		fill('processor_span_id_placeholder', 'attributes.span');
		await waitFor(() => expect(screen.queryAllByText(message)).toHaveLength(0));
	});
});
