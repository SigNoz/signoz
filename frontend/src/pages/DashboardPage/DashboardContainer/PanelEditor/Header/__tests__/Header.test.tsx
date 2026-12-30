import type { ComponentProps } from 'react';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';
import { useIsAIAssistantEnabled } from 'hooks/useIsAIAssistantEnabled';
import { TestRouter } from 'tests/router';

import Header from '../Header';

jest.mock('hooks/useIsAIAssistantEnabled', () => ({
	useIsAIAssistantEnabled: jest.fn(),
}));

jest.mock('hooks/useGetTenantLicense', () => ({
	useGetTenantLicense: (): unknown => ({
		isCloudUser: true,
		isEnterpriseSelfHostedUser: false,
	}),
}));

jest.mock('api/common/logEvent', () => ({
	__esModule: true,
	default: jest.fn(),
}));

const mockUseIsAIAssistantEnabled = useIsAIAssistantEnabled as jest.Mock;

function renderHeader(
	props: Partial<ComponentProps<typeof Header>> = {},
): void {
	render(
		<TestRouter>
			<Header
				isDirty={false}
				isSaving={false}
				onSave={jest.fn()}
				onClose={jest.fn()}
				{...props}
			/>
		</TestRouter>,
	);
}

describe('PanelEditor Header', () => {
	afterEach(() => {
		mockUseIsAIAssistantEnabled.mockReset();
	});

	// The editor is a full page, so the side nav's Noz entry point is gone while it is
	// open — the header has to offer it instead.
	it('offers Noz alongside the editor actions', () => {
		mockUseIsAIAssistantEnabled.mockReturnValue(true);

		renderHeader();

		expect(screen.getByRole('button', { name: 'Open Noz' })).toBeInTheDocument();
		expect(screen.getByTestId('panel-editor-v2-save')).toBeInTheDocument();
		expect(screen.getByTestId('panel-editor-v2-close')).toBeInTheDocument();
	});

	it('omits Noz when the AI assistant is disabled', () => {
		mockUseIsAIAssistantEnabled.mockReturnValue(false);

		renderHeader();

		expect(
			screen.queryByRole('button', { name: 'Open Noz' }),
		).not.toBeInTheDocument();
		expect(screen.getByTestId('panel-editor-v2-save')).toBeInTheDocument();
	});

	it('keeps Save enabled even when there are no unsaved edits', () => {
		mockUseIsAIAssistantEnabled.mockReturnValue(false);

		renderHeader({ isDirty: false });

		expect(screen.getByTestId('panel-editor-v2-save')).not.toHaveAttribute(
			'aria-disabled',
			'true',
		);
	});

	it('disables Save only while read-only or saving', () => {
		mockUseIsAIAssistantEnabled.mockReturnValue(false);

		renderHeader({
			isDirty: true,
			readOnly: true,
			readOnlyTooltip: 'Locked',
		});

		expect(screen.getByTestId('panel-editor-v2-save')).toHaveAttribute(
			'aria-disabled',
			'true',
		);
	});

	it('blocks Save and says why while an edit is open', async () => {
		mockUseIsAIAssistantEnabled.mockReturnValue(false);
		const onSave = jest.fn();
		const user = userEvent.setup(NO_DELAY_USER_EVENT);

		renderHeader({ saveBlockedReason: 'Save or discard this axis', onSave });
		const save = screen.getByTestId('panel-editor-v2-save');
		await user.hover(save);
		expect(
			(await screen.findAllByText('Save or discard this axis')).length,
		).toBeGreaterThan(0);

		await user.click(save);
		expect(onSave).not.toHaveBeenCalled();
	});

	it('shows the Unsaved Changes badge only when there are unsaved edits', () => {
		mockUseIsAIAssistantEnabled.mockReturnValue(false);

		renderHeader({ isDirty: false });
		expect(
			screen.queryByTestId('panel-editor-v2-unsaved-badge'),
		).not.toBeInTheDocument();

		renderHeader({ isDirty: true });
		expect(
			screen.getByTestId('panel-editor-v2-unsaved-badge'),
		).toBeInTheDocument();
	});
});
