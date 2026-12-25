import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as alertState from 'container/CreateAlert/context';

import EvaluationSettings from '../EvaluationSettings';
import {
	createMockAlertContextState,
	createMockEvaluationWindowState,
} from './testUtils';

jest.mock('container/CreateAlert/utils', () => ({
	...jest.requireActual('container/CreateAlert/utils'),
}));

const mockSetEvaluationWindow = jest.fn();
jest.spyOn(alertState, 'useCreateAlertState').mockReturnValue(
	createMockAlertContextState({
		setEvaluationWindow: mockSetEvaluationWindow,
	}),
);

describe('EvaluationSettings', () => {
	it('should render the condensed evaluation settings layout', () => {
		render(<EvaluationSettings />);
		expect(
			screen.getByTestId('condensed-evaluation-settings-container'),
		).toBeInTheDocument();
		// Verify that default option is selected
		expect(screen.getByText('Rolling')).toBeInTheDocument();
		expect(screen.getByText('Last 5 minutes')).toBeInTheDocument();
	});

	it('stays open while a select inside it opens and picks an option', async () => {
		const user = userEvent.setup();
		jest.spyOn(alertState, 'useCreateAlertState').mockReturnValue(
			createMockAlertContextState({
				evaluationWindow: createMockEvaluationWindowState({
					windowType: 'cumulative',
					timeframe: 'currentHour',
				}),
				setEvaluationWindow: mockSetEvaluationWindow,
			}),
		);
		render(<EvaluationSettings />);

		await user.click(screen.getByTestId('evaluation-settings-button'));
		await user.click(
			await screen.findByTestId('evaluation-window-details-starting-at-select'),
		);
		await user.click(await screen.findByRole('option', { name: '10' }));

		expect(mockSetEvaluationWindow).toHaveBeenCalledWith({
			type: 'SET_STARTING_AT',
			payload: expect.objectContaining({ number: '10' }),
		});
		await waitFor(() =>
			expect(screen.queryByRole('option')).not.toBeInTheDocument(),
		);
		expect(
			screen.getByTestId('evaluation-window-details-starting-at-select'),
		).toBeInTheDocument();
	});
});
