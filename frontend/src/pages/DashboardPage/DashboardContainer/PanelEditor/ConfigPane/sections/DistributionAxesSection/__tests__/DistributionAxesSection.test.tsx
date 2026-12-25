import type { ComponentProps } from 'react';
import { DashboardtypesDistributionYScaleDTO } from 'api/generated/services/sigNoz.schemas';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import DistributionAxesSection from '../DistributionAxesSection';

describe('DistributionAxesSection', () => {
	it('opens on the defaults the chart draws: every bucket, linear counts', () => {
		render(<DistributionAxesSection value={undefined} onChange={jest.fn()} />);

		expect(
			screen.getByText(
				'Hides buckets outside the range. Leave empty to show them all.',
			),
		).toBeInTheDocument();
		expect(
			screen.getByText('Bar heights proportional to counts.'),
		).toBeInTheDocument();
	});

	it('writes the x min without dropping the max or the y scale', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onChange = jest.fn() as jest.MockedFunction<
			ComponentProps<typeof DistributionAxesSection>['onChange']
		>;
		render(
			<DistributionAxesSection
				value={{
					x: { max: 100 },
					y: { scale: DashboardtypesDistributionYScaleDTO.log },
				}}
				onChange={onChange}
			/>,
		);

		await user.click(
			screen.getByTestId('panel-editor-v2-distribution-x-min-field'),
		);
		await user.paste('10');

		expect(onChange).toHaveBeenCalledWith({
			x: { min: 10, max: 100 },
			y: { scale: DashboardtypesDistributionYScaleDTO.log },
		});
	});

	it('flags a min above the max', () => {
		render(
			<DistributionAxesSection
				value={{ x: { min: 100, max: 10 } }}
				onChange={jest.fn()}
			/>,
		);

		expect(
			screen.getByText("Min can't be greater than max."),
		).toBeInTheDocument();
	});

	it('writes the y scale', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onChange = jest.fn() as jest.MockedFunction<
			ComponentProps<typeof DistributionAxesSection>['onChange']
		>;
		render(<DistributionAxesSection value={undefined} onChange={onChange} />);

		await user.click(
			screen.getByTestId('panel-editor-v2-distribution-y-scale-log'),
		);

		expect(onChange).toHaveBeenCalledWith({
			y: { scale: DashboardtypesDistributionYScaleDTO.log },
		});
	});
});
