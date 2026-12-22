import type { ComponentProps } from 'react';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import DistributionPercentilesField from '../DistributionPercentilesField';
import { resolvePercentileItems } from '../percentileOptions';

describe('DistributionPercentilesField', () => {
	it("opens on the new panel's seed, with the values picker shown", () => {
		render(
			<DistributionPercentilesField
				value={undefined}
				defaultValue={{ enabled: true, values: [50, 90, 99] }}
				onChange={jest.fn()}
			/>,
		);

		expect(
			screen.getByTestId('panel-editor-v2-percentile-values'),
		).toBeInTheDocument();
	});

	it('turns markers off, keeping the values for when they come back', async () => {
		const onChange = jest.fn() as jest.MockedFunction<
			ComponentProps<typeof DistributionPercentilesField>['onChange']
		>;
		render(
			<DistributionPercentilesField
				value={{ enabled: true, values: [75] }}
				onChange={onChange}
			/>,
		);

		await userEvent
			.setup(NO_DELAY_USER_EVENT)
			.click(screen.getByTestId('panel-editor-v2-percentile-markers'));

		expect(onChange).toHaveBeenCalledWith({ enabled: false, values: [75] });
	});

	it('hides the values picker while markers are off', () => {
		render(
			<DistributionPercentilesField
				value={{ enabled: false, values: [75] }}
				onChange={jest.fn()}
			/>,
		);

		expect(
			screen.queryByTestId('panel-editor-v2-percentile-values'),
		).not.toBeInTheDocument();
	});
});

describe('DistributionPercentilesField limit', () => {
	it('says when the limit is reached', () => {
		const { rerender } = render(
			<DistributionPercentilesField
				value={{ enabled: true, values: [50, 90, 99] }}
				onChange={jest.fn()}
			/>,
		);
		expect(
			screen.getByTestId('panel-editor-v2-percentile-limit'),
		).toHaveTextContent('Up to 5.');

		rerender(
			<DistributionPercentilesField
				value={{ enabled: true, values: [50, 75, 90, 95, 99] }}
				onChange={jest.fn()}
			/>,
		);
		expect(
			screen.getByTestId('panel-editor-v2-percentile-limit'),
		).toHaveTextContent('Limit of 5 reached; remove one to pick another.');
	});
});

describe('resolvePercentileItems', () => {
	it('adds a saved value missing from the presets, in order', () => {
		expect(resolvePercentileItems([97]).map(({ label }) => label)).toStrictEqual([
			'p50',
			'p75',
			'p90',
			'p95',
			'p97',
			'p99',
			'p99.9',
		]);
	});

	it('resets cleared percentiles to the saved ones', async () => {
		const onChange = jest.fn() as jest.MockedFunction<
			ComponentProps<typeof DistributionPercentilesField>['onChange']
		>;
		render(
			<DistributionPercentilesField
				value={{ enabled: true, values: [] }}
				savedValue={{ enabled: true, values: [50, 90, 99] }}
				onChange={onChange}
			/>,
		);

		await userEvent.setup().click(screen.getByTestId('config-field-reset'));

		expect(onChange).toHaveBeenCalledWith({
			enabled: true,
			values: [50, 90, 99],
		});
	});

	it('offers no Reset when the values match the saved ones', () => {
		render(
			<DistributionPercentilesField
				value={{ enabled: true, values: [50, 90, 99] }}
				savedValue={{ enabled: true, values: [50, 90, 99] }}
				onChange={jest.fn()}
			/>,
		);

		expect(screen.queryByTestId('config-field-reset')).not.toBeInTheDocument();
	});
});
