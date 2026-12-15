import type { ComponentProps } from 'react';
import {
	KnownAssistantSurfaceDTO,
	type ManualReferenceDTO,
} from '@signozhq/noz-client';
import {
	type DashboardtypesListedDashboardForUserV2DTO,
	DashboardtypesSourceDTO,
	type ListDashboardsForUserV2200,
} from 'api/generated/services/sigNoz.schemas';
import { rest, server } from 'mocks-server/server';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import ChatInput from '../ChatInput';

const DASHBOARDS: DashboardtypesListedDashboardForUserV2DTO[] = Array.from(
	{ length: 9 },
	(_, index) => ({
		id: `d${index + 1}`,
		name: `Dashboard ${index + 1}`,
		spec: {},
		legacy: false,
		locked: false,
		orgId: 'org-1',
		pinned: false,
		schemaVersion: 'v6',
		source: DashboardtypesSourceDTO.user,
		tags: [],
	}),
);
const DASHBOARD_LIST: ListDashboardsForUserV2200 = {
	status: 'success',
	data: { dashboards: DASHBOARDS, reservedKeywords: [], tags: [], total: 9 },
};

beforeEach(() => {
	server.use(
		rest.get('*/api/v2/users/me/dashboards', (_req, res, ctx) =>
			res(ctx.json(DASHBOARD_LIST)),
		),
	);
});

type ChatInputProps = ComponentProps<typeof ChatInput>;

describe('ChatInput — context pills', () => {
	it('names the page by its surface and root, and dismisses it', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onDismissPage = jest.fn() as jest.MockedFunction<
			NonNullable<ChatInputProps['onDismissPage']>
		>;
		render(
			<ChatInput
				onSend={jest.fn()}
				page={{
					surface: KnownAssistantSurfaceDTO.servicedetail,
					root: {
						kind: 'service',
						resourceId: 'checkout',
						resourceName: 'checkout',
					},
				}}
				onDismissPage={onDismissPage}
			/>,
		);

		expect(screen.getByTestId('ai-page-pill')).toHaveTextContent(
			'Service :checkout',
		);
		await user.click(screen.getByTestId('ai-page-pill-remove'));

		expect(onDismissPage).toHaveBeenCalledTimes(1);
	});

	it('sends picked resources as mentions', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onSend = jest.fn() as jest.MockedFunction<ChatInputProps['onSend']>;
		render(<ChatInput onSend={onSend} />);

		await user.click(screen.getByTestId('ai-chat-input-add-context'));
		await user.click(
			await screen.findByTestId('ai-context-option-Dashboards-d1'),
		);
		await user.click(screen.getByTestId('ai-context-option-Dashboards-d2'));
		await user.type(screen.getByTestId('ai-chat-input-textarea'), 'hi{Enter}');

		const mentions: ManualReferenceDTO[] = DASHBOARDS.slice(0, 2).map(
			({ id, name }) => ({
				kind: 'dashboard',
				resourceId: id,
				resourceName: name,
			}),
		);
		expect(onSend).toHaveBeenCalledWith('hi', undefined, mentions);
	});

	it('disables the other options once eight are picked', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<ChatInput onSend={jest.fn()} />);

		await user.click(screen.getByTestId('ai-chat-input-add-context'));
		await screen.findByTestId('ai-context-option-Dashboards-d1');
		for (const { id } of DASHBOARDS.slice(0, 8)) {
			await user.click(screen.getByTestId(`ai-context-option-Dashboards-${id}`));
		}

		expect(screen.getByTestId('ai-context-option-Dashboards-d9')).toHaveAttribute(
			'aria-disabled',
			'true',
		);
		expect(screen.getByTestId('ai-context-option-Dashboards-d8')).toHaveAttribute(
			'aria-disabled',
			'false',
		);
	});
});
