import { initialQueriesMap } from 'constants/queryBuilder';
import { rest, server } from 'mocks-server/server';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';
import { DataTypes } from 'types/api/queryBuilder/queryAutocompleteResponse';

import BreakoutPicker from '../components/BreakoutPicker';

const FIELDS_KEYS = 'http://localhost/api/v1/fields/keys';

const queryData = {
	...initialQueriesMap.traces.builder.queryData[0],
	groupBy: [{ key: 'service.name', dataType: DataTypes.String, type: 'tag' }],
};

const respondWith = (names: string[]): void =>
	server.use(
		rest.get(FIELDS_KEYS, (req, res, ctx) =>
			res(
				ctx.json({
					status: 'success',
					data: {
						complete: true,
						keys: Object.fromEntries(
							req.url.searchParams.get('signal') === 'traces'
								? names.map((name) => [name, [{ name, fieldDataType: 'string' }]])
								: [],
						),
					},
				}),
			),
		),
	);

describe('BreakoutPicker', () => {
	it("offers the signal's attributes the query is not grouped by, and hands over the pick", async () => {
		respondWith(['service.name', 'host.name']);
		const onPick = jest.fn();
		render(<BreakoutPicker queryData={queryData} onPick={onPick} />);

		const option = await screen.findByTestId(
			'drilldown-breakout-option-host.name',
		);
		expect(
			screen.queryByTestId('drilldown-breakout-option-service.name'),
		).not.toBeInTheDocument();
		await userEvent.setup(NO_DELAY_USER_EVENT).click(option);

		expect(onPick).toHaveBeenCalledWith({
			key: 'host.name',
			dataType: DataTypes.String,
			type: '',
		});
	});

	it('lists an attribute once when it is both a resource and an attribute', async () => {
		server.use(
			rest.get(FIELDS_KEYS, (_, res, ctx) =>
				res(
					ctx.json({
						status: 'success',
						data: {
							complete: true,
							keys: {
								'host.name': [
									{ name: 'host.name', fieldContext: 'resource' },
									{ name: 'host.name', fieldContext: 'attribute' },
								],
							},
						},
					}),
				),
			),
		);
		render(<BreakoutPicker queryData={queryData} onPick={jest.fn()} />);

		await expect(
			screen.findAllByTestId('drilldown-breakout-option-host.name'),
		).resolves.toHaveLength(1);
	});

	it("asks for the meter's attributes on a meter query", async () => {
		const sources: (string | null)[] = [];
		server.use(
			rest.get(FIELDS_KEYS, (req, res, ctx) => {
				sources.push(req.url.searchParams.get('source'));
				return res(
					ctx.json({ status: 'success', data: { complete: true, keys: {} } }),
				);
			}),
		);
		render(
			<BreakoutPicker
				queryData={{
					...initialQueriesMap.metrics.builder.queryData[0],
					source: 'meter',
				}}
				onPick={jest.fn()}
			/>,
		);

		await screen.findByText('No matching attributes');
		expect(sources).toStrictEqual(['meter']);
	});

	it('says there is no match when the search finds none', async () => {
		respondWith([]);
		render(<BreakoutPicker queryData={queryData} onPick={jest.fn()} />);

		await waitFor(() =>
			expect(screen.getByTestId('drilldown-breakout-message')).toHaveTextContent(
				'No matching attributes',
			),
		);
	});

	it('says the attributes could not load when the request fails', async () => {
		server.use(rest.get(FIELDS_KEYS, (_, res, ctx) => res(ctx.status(500))));
		render(<BreakoutPicker queryData={queryData} onPick={jest.fn()} />);

		await waitFor(() =>
			expect(screen.getByTestId('drilldown-breakout-message')).toHaveTextContent(
				'Could not load attributes',
			),
		);
	});
});
