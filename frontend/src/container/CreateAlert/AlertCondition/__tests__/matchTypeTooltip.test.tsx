import {
	AlertThresholdMatchType,
	AlertThresholdOperator,
} from 'container/CreateAlert/context/types';
import { render, screen } from 'tests/test-utils';

import { getMatchTypeTooltip, stopTooltipClick } from '../utils';

const renderTooltip = (): void => {
	render(
		<div data-testid="option">
			<div data-testid="tooltip">
				{getMatchTypeTooltip(
					AlertThresholdMatchType.AT_LEAST_ONCE,
					AlertThresholdOperator.IS_ABOVE,
				)}
			</div>
		</div>,
	);
};

/** Clicks `target` inside a tooltip wired like the match type dropdown's. */
const clickInTooltip = (
	target: Element,
): { defaultPrevented: boolean; reachedOption: boolean } => {
	const tooltip = screen.getByTestId('tooltip');
	const option = screen.getByTestId('option');
	const onOptionClick = jest.fn();
	option.addEventListener('click', onOptionClick);
	tooltip.addEventListener('click', stopTooltipClick, true);

	const event = new MouseEvent('click', { bubbles: true, cancelable: true });
	target.dispatchEvent(event);

	return {
		defaultPrevented: event.defaultPrevented,
		reachedOption: onOptionClick.mock.calls.length > 0,
	};
};

describe('match type tooltip Learn more link', () => {
	it('opens the match type docs', () => {
		renderTooltip();

		expect(screen.getByTestId('match-type-learn-more')).toHaveAttribute(
			'href',
			'https://signoz.io/docs/alerts-management/metrics-based-alerts/?utm_source=product&utm_medium=alert-condition-match-type#match-type',
		);
	});

	it('opens when clicked, without selecting the option', () => {
		renderTooltip();

		expect(clickInTooltip(screen.getByTestId('match-type-learn-more'))).toEqual({
			defaultPrevented: false,
			reachedOption: false,
		});
	});

	it('keeps a click on the tooltip text from selecting the option', () => {
		renderTooltip();

		expect(clickInTooltip(screen.getByText(/Example:/))).toEqual({
			defaultPrevented: true,
			reachedOption: false,
		});
	});
});
