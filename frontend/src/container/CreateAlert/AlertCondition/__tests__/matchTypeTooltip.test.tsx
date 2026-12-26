import {
	AlertThresholdMatchType,
	AlertThresholdOperator,
} from 'container/CreateAlert/context/types';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import { getMatchTypeTooltip } from '../utils';

const onOptionClick = jest.fn();

/** The tooltip is a Select option's label, so its clicks bubble to the option. */
const renderTooltip = (): void => {
	render(
		// oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
		<div onClick={onOptionClick}>
			{getMatchTypeTooltip(
				AlertThresholdMatchType.AT_LEAST_ONCE,
				AlertThresholdOperator.IS_ABOVE,
			)}
		</div>,
	);
};

describe('match type tooltip Learn more link', () => {
	beforeEach(() => onOptionClick.mockClear());

	it('opens the match type docs', () => {
		renderTooltip();

		expect(screen.getByTestId('match-type-learn-more')).toHaveAttribute(
			'href',
			'https://signoz.io/docs/alerts-management/metrics-based-alerts/?utm_source=product&utm_medium=alert-condition-match-type#match-type',
		);
	});

	it('opens when clicked, without selecting the option', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderTooltip();
		const link = screen.getByTestId('match-type-learn-more');
		const clicks: Event[] = [];
		link.addEventListener('click', (e) => clicks.push(e));

		await user.click(link);

		expect(clicks).toHaveLength(1);
		expect(clicks[0].defaultPrevented).toBe(false);
		expect(onOptionClick).not.toHaveBeenCalled();
	});

	it('keeps a click on the tooltip text from selecting the option', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderTooltip();

		await user.click(screen.getByTestId('match-type-tooltip'));

		expect(onOptionClick).not.toHaveBeenCalled();
	});
});
