import { rest, server } from 'mocks-server/server';
import { render, waitFor } from 'tests/test-utils';

import QueryVariableFields from '../QueryVariableFields';

jest.mock('components/CodeEditor', () => ({
	__esModule: true,
	default: (): JSX.Element => <div />,
}));

const VARIABLES_QUERY_URL = 'http://localhost/api/v2/variables/query';

function failWith(code: string, message: string): void {
	server.use(
		rest.post(VARIABLES_QUERY_URL, (_req, res, ctx) =>
			res(
				ctx.status(400),
				ctx.json({
					status: 'error',
					error: { code, message, url: '', errors: [] },
				}),
			),
		),
	);
}

function renderFields(): {
	onPreview: jest.MockedFunction<(values: (string | number)[]) => void>;
	onError: jest.MockedFunction<(message: string | null) => void>;
} {
	const onPreview: jest.MockedFunction<(values: (string | number)[]) => void> =
		jest.fn();
	const onError: jest.MockedFunction<(message: string | null) => void> =
		jest.fn();
	render(
		<QueryVariableFields
			queryValue="SELECT name FROM t WHERE env = $env"
			variables={{ env: 'prod' }}
			onChange={jest.fn()}
			onPreview={onPreview}
			onError={onError}
		/>,
	);
	return { onPreview, onError };
}

describe('QueryVariableFields', () => {
	it('sends the query with the sibling and time variables and previews the values', async () => {
		let body: { query?: string; variables?: Record<string, unknown> } = {};
		server.use(
			rest.post(VARIABLES_QUERY_URL, async (req, res, ctx) => {
				body = await req.json();
				return res(
					ctx.status(200),
					ctx.json({ status: 'success', data: { variableValues: ['cart', 2] } }),
				);
			}),
		);

		const { onPreview } = renderFields();

		await waitFor(() => expect(onPreview).toHaveBeenCalledWith(['cart', 2]));
		expect(body).toStrictEqual({
			query: 'SELECT name FROM t WHERE env = $env',
			variables: {
				env: 'prod',
				start_timestamp: expect.any(Number),
				end_timestamp: expect.any(Number),
				start_timestamp_ms: expect.any(Number),
				end_timestamp_ms: expect.any(Number),
				start_timestamp_nano: expect.any(Number),
				end_timestamp_nano: expect.any(Number),
			},
		});
	});

	it.each(['clickhouse_sql_unparseable', 'syntax_error'])(
		'points at the dependent variables on %s',
		async (code) => {
			failWith(code, 'invalid ClickHouse SQL: line 1:37 unexpected token');

			const { onError, onPreview } = renderFields();

			await waitFor(() =>
				expect(onError).toHaveBeenCalledWith(
					'Please make sure query is valid and dependent variables are selected',
				),
			);
			expect(onPreview).toHaveBeenCalledWith([]);
		},
	);

	it('shows the message of any other error', async () => {
		failWith('unknown_table', 'Unknown table t');

		const { onError } = renderFields();

		await waitFor(() => expect(onError).toHaveBeenCalledWith('Unknown table t'));
	});
});
