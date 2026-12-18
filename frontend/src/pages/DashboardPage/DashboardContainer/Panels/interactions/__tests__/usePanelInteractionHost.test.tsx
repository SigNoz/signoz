import { act, render, renderHook, screen, waitFor } from 'tests/test-utils';
import {
	type DashboardtypesPanelDTO,
	TelemetrytypesSignalDTO,
} from 'api/generated/services/sigNoz.schemas';
import { EQueryType } from 'types/common/dashboard';

import type { InteractionContext } from '../types';
import { usePanelInteractionHost } from '../usePanelInteractionHost';

const mockGetBuilderQueries = jest.fn();
const mockGetPanelQueryType = jest.fn();
let mockDrilldownVisible = true;

jest.mock(
	'pages/DashboardPage/DashboardContainer/Panels/utils/getBuilderQueries',
	() => ({
		getBuilderQueries: (...args: unknown[]): unknown =>
			mockGetBuilderQueries(...args),
	}),
);
jest.mock(
	'pages/DashboardPage/DashboardContainer/Panels/utils/getPanelQueryType',
	() => ({
		getPanelQueryType: (...args: unknown[]): unknown =>
			mockGetPanelQueryType(...args),
	}),
);
jest.mock(
	'pages/DashboardPage/DashboardContainer/controls/useDashboardControl',
	() => ({
		useDashboardControl: (): boolean => mockDrilldownVisible,
	}),
);
// The actions read the app (router, redux, react-query); this suite is about the host.
jest.mock('../PanelActions', () => ({
	__esModule: true,
	default: ({
		context,
		onClose,
	}: {
		context: InteractionContext;
		onClose: () => void;
	}): JSX.Element => (
		<button type="button" data-testid="panel-actions" onClick={onClose}>
			{context.label}
		</button>
	),
}));

const panel = (kind: string): DashboardtypesPanelDTO =>
	({
		kind: 'Panel',
		spec: { plugin: { kind, spec: {} }, queries: [] },
	}) as unknown as DashboardtypesPanelDTO;

const context: InteractionContext = {
	panelId: 'p1',
	queryName: 'A',
	signal: TelemetrytypesSignalDTO.logs,
	filters: [],
	label: 'frontend',
};

function Host({
	kind = 'signoz/TimeSeriesPanel',
}: {
	kind?: string;
}): JSX.Element {
	const { interactions, menu } = usePanelInteractionHost(panel(kind), 'p1');
	return (
		<>
			<button
				type="button"
				data-testid="open"
				onClick={(): void => interactions?.openMenu(context, { x: 10, y: 20 })}
			>
				open
			</button>
			{menu}
		</>
	);
}

describe('usePanelInteractionHost', () => {
	beforeEach(() => {
		mockDrilldownVisible = true;
		mockGetPanelQueryType.mockReturnValue(EQueryType.QUERY_BUILDER);
		mockGetBuilderQueries.mockReturnValue([{ name: 'A', disabled: false }]);
	});

	const hasInteractions = (kind = 'signoz/TimeSeriesPanel'): boolean =>
		renderHook(() => usePanelInteractionHost(panel(kind), 'p1')).result.current
			.interactions !== undefined;

	it('arms a builder-authored panel of a kind with actions', () => {
		expect(hasInteractions()).toBe(true);
		mockGetPanelQueryType.mockReturnValue(EQueryType.AI_QUERY_BUILDER);
		expect(hasInteractions()).toBe(true);
	});

	it('leaves a panel alone without a builder query, with every query disabled, or when the kind opts out', () => {
		mockGetPanelQueryType.mockReturnValue(EQueryType.PROM);
		expect(hasInteractions()).toBe(false);

		mockGetPanelQueryType.mockReturnValue(EQueryType.QUERY_BUILDER);
		mockGetBuilderQueries.mockReturnValue([{ name: 'A', disabled: true }]);
		expect(hasInteractions()).toBe(false);

		mockGetBuilderQueries.mockReturnValue([{ name: 'A', disabled: false }]);
		expect(hasInteractions('signoz/ListPanel')).toBe(false);
	});

	it('leaves every panel alone when the host hides the drilldown control', () => {
		mockDrilldownVisible = false;
		expect(hasInteractions()).toBe(false);
	});

	it('opens the actions in a menu at the point, and closes it from an action', async () => {
		render(<Host />);
		expect(screen.queryByTestId('panel-actions')).not.toBeInTheDocument();

		await act(async () => {
			screen.getByTestId('open').click();
		});
		await expect(screen.findByTestId('panel-actions')).resolves.toHaveTextContent(
			'frontend',
		);

		await act(async () => {
			screen.getByTestId('panel-actions').click();
		});
		expect(screen.queryByTestId('panel-actions')).not.toBeInTheDocument();
	});

	it('closes the menu when the page scrolls, since it would stay behind', async () => {
		render(<Host />);
		await act(async () => {
			screen.getByTestId('open').click();
		});
		await screen.findByTestId('panel-actions');

		await act(async () => {
			window.dispatchEvent(new Event('scroll'));
		});

		await waitFor(() =>
			expect(screen.queryByTestId('panel-actions')).not.toBeInTheDocument(),
		);
	});
});
