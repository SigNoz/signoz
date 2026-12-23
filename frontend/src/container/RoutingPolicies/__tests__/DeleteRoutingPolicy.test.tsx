import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import DeleteRoutingPolicy from '../DeleteRoutingPolicy';
import { MOCK_ROUTING_POLICY_1 } from './testUtils';

const mockRoutingPolicy = MOCK_ROUTING_POLICY_1;
const mockHandleDelete = jest.fn(async (): Promise<void> => {});
const mockHandleClose = jest.fn();

const DELETE_BUTTON_TEXT = 'Delete Routing Policy';
const CANCEL_BUTTON_TEXT = 'Cancel';

describe('DeleteRoutingPolicy', () => {
	it('renders base layout with routing policy', () => {
		render(
			<DeleteRoutingPolicy
				routingPolicy={mockRoutingPolicy}
				handleDelete={mockHandleDelete}
				handleClose={mockHandleClose}
			/>,
		);
		expect(
			screen.getByRole('alertdialog', { name: DELETE_BUTTON_TEXT }),
		).toBeInTheDocument();
		expect(
			screen.getByText(/Are you sure you want to delete/i),
		).toBeInTheDocument();
		expect(screen.getByText(mockRoutingPolicy.name)).toBeInTheDocument();
		expect(
			screen.getByText(
				/Deleting a routing policy is irreversible and cannot be undone\./i,
			),
		).toBeInTheDocument();
		expect(
			screen.getByRole('button', { name: CANCEL_BUTTON_TEXT }),
		).toBeInTheDocument();
		expect(
			screen.getByRole('button', { name: DELETE_BUTTON_TEXT }),
		).toBeInTheDocument();
	});

	it('should call handleDelete when delete button is clicked', () => {
		render(
			<DeleteRoutingPolicy
				routingPolicy={mockRoutingPolicy}
				handleDelete={mockHandleDelete}
				handleClose={mockHandleClose}
			/>,
		);
		fireEvent.click(screen.getByRole('button', { name: DELETE_BUTTON_TEXT }));
		expect(mockHandleDelete).toHaveBeenCalled();
	});

	it('should call handleClose when cancel button is clicked', () => {
		render(
			<DeleteRoutingPolicy
				routingPolicy={mockRoutingPolicy}
				handleDelete={mockHandleDelete}
				handleClose={mockHandleClose}
			/>,
		);
		fireEvent.click(screen.getByRole('button', { name: CANCEL_BUTTON_TEXT }));
		expect(mockHandleClose).toHaveBeenCalled();
	});

	it('should be disabled when deleting routing policy', async () => {
		mockHandleDelete.mockReturnValueOnce(new Promise(() => {}));
		render(
			<DeleteRoutingPolicy
				routingPolicy={mockRoutingPolicy}
				handleDelete={mockHandleDelete}
				handleClose={mockHandleClose}
			/>,
		);
		fireEvent.click(screen.getByRole('button', { name: DELETE_BUTTON_TEXT }));
		await waitFor(() =>
			expect(
				screen.getByRole('button', { name: DELETE_BUTTON_TEXT }),
			).toHaveAttribute('aria-busy', 'true'),
		);
		expect(
			screen.getByRole('button', { name: CANCEL_BUTTON_TEXT }),
		).toHaveAttribute('aria-disabled', 'true');
	});
});
