import React from 'react';
import {
	act,
	render as renderBare,
	screen,
	NO_DELAY_USER_EVENT,
	userEvent,
	waitFor,
} from 'tests/test-utils';
import type uPlot from 'uplot';

import { createTestPlot, rectAt } from '../../__tests__/fixtures/testPlot';

import { TooltipRenderArgs } from '../../components/types';
import { UPlotConfigBuilder } from '../../config/UPlotConfigBuilder';
import { PlotContextProvider, usePlotContext } from '../../context/PlotContext';
import TooltipPlugin from '../TooltipPlugin/TooltipPlugin';
import {
	DashboardCursorSync,
	HitPriority,
	type InteractionHooks,
} from '../../interaction/types';
import {
	DEFAULT_PIN_TOOLTIP_KEY,
	type TooltipPluginProps,
} from '../TooltipPlugin/types';

// ---------------------------------------------------------------------------
// Mock helpers
// ---------------------------------------------------------------------------

/** Captures the hooks the tooltip registers, with their removers. */
class TestConfigBuilder extends UPlotConfigBuilder {
	public registeredHooks: { type: string; handler: unknown }[] = [];

	public removeCallbacks: jest.Mock[] = [];

	public addHook<T extends keyof uPlot.Hooks.Defs>(
		type: T,
		hook: uPlot.Hooks.Defs[T],
	): () => void {
		this.registeredHooks.push({
			type: String(type),
			handler: hook,
		});
		const remove = jest.fn(super.addHook(type, hook));
		this.removeCallbacks.push(remove);
		return remove;
	}
}

type ConfigMock = TestConfigBuilder;

function createConfigMock(): ConfigMock {
	return new TestConfigBuilder({ id: 'test-widget' });
}

/** The tooltip registers the interaction plugin's hooks, so they keep its signatures. */
function getHandler<K extends keyof InteractionHooks>(
	config: ConfigMock,
	hookName: K,
): InteractionHooks[K] {
	const entry = config.registeredHooks.find((h) => h.type === hookName);
	if (!entry) {
		throw new Error(`Hook "${hookName}" was not registered on config`);
	}
	return entry.handler as InteractionHooks[K];
}

function syncOptions(config: ConfigMock): uPlot.Cursor.Sync | undefined {
	return config.getCursorConfig().sync;
}

function createFakePlot() {
	return Object.assign(
		createTestPlot({
			over: document.createElement('div'),
			root: document.createElement('div'),
			rect: rectAt(0, 0),
			// On-plot coordinates, so the pin guards pass. No event means a synced move.
			cursor: {
				event: new MouseEvent('mousemove'),
				left: 50,
				top: 50,
				idx: 0,
				idxs: [null, 0],
			},
			series: [{}, { label: 'a', stroke: '#f00' }],
			data: [[0], [0]],
		}),
		{
			setCursor: jest.fn<void, [uPlot.Cursor]>(),
			setSeries: jest.fn(),
			posToVal: jest.fn((value: number) => value),
		},
	);
}

type FakePlot = ReturnType<typeof createFakePlot>;

/** Registers a plot on the context before the tooltip mounts, as a hot reload would find it. */
function LatePlot({ plot }: { plot: uPlot }): null {
	const { setPlotContextInitialState } = usePlotContext();
	setPlotContextInitialState({ uPlotInstance: plot });
	return null;
}

/** The tooltip always lives inside a chart's plot context. */
const inPlotContext = (ui: React.ReactElement): React.ReactElement =>
	React.createElement(PlotContextProvider, null, ui);
const render = (ui: React.ReactElement): ReturnType<typeof renderBare> => {
	const result = renderBare(inPlotContext(ui));
	return {
		...result,
		rerender: (next: React.ReactElement): void =>
			result.rerender(inPlotContext(next)),
	};
};

async function pressKey(key: string): Promise<void> {
	await userEvent
		.setup(NO_DELAY_USER_EVENT)
		.keyboard(key.length > 1 ? `{${key}}` : key);
}

function container(): HTMLElement {
	return screen.getByTestId('tooltip-plugin-container');
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('TooltipPlugin', () => {
	beforeEach(() => {
		jest.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
			(callback as FrameRequestCallback)(0);
			return 0;
		});
		jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
	});

	afterEach(() => {
		jest.restoreAllMocks();
	});

	/** Renders the plugin, initialises a fake plot and focuses a series. */
	function renderAndActivateHover(
		config: ConfigMock,
		renderFn: (
			args: TooltipRenderArgs,
		) => React.ReactNode = (): React.ReactNode =>
			React.createElement('div', null, 'tooltip-body'),
		extraProps: Partial<React.ComponentProps<typeof TooltipPlugin>> = {},
	): FakePlot {
		render(
			React.createElement(TooltipPlugin, {
				config,
				render: renderFn,
				syncMode: DashboardCursorSync.None,
				...extraProps,
			}),
		);

		const fakePlot = createFakePlot();
		act(() => {
			getHandler(config, 'init')(fakePlot);
			getHandler(config, 'setSeries')(fakePlot, 1, { focus: true });
		});

		return fakePlot;
	}

	async function renderPinned(
		config: ConfigMock,
		extraProps: Partial<React.ComponentProps<typeof TooltipPlugin>> = {},
	): Promise<FakePlot> {
		const fakePlot = renderAndActivateHover(config, undefined, {
			canPinTooltip: true,
			...extraProps,
		});
		await pressKey(DEFAULT_PIN_TOOLTIP_KEY);
		expect(container().dataset.pinned).toBe('true');
		return fakePlot;
	}

	describe('before any interaction', () => {
		it('does not render anything until the plot exists', () => {
			const config = createConfigMock();
			render(
				React.createElement(TooltipPlugin, {
					config,
					render: () => React.createElement('div', null, 'tooltip-body'),
					syncMode: DashboardCursorSync.None,
				}),
			);
			expect(screen.queryByTestId('tooltip-plugin-container')).toBeNull();
		});

		it('registers the interaction hooks on the builder', () => {
			const config = createConfigMock();
			render(
				React.createElement(TooltipPlugin, {
					config,
					render: () => null,
					syncMode: DashboardCursorSync.None,
				}),
			);
			expect(config.registeredHooks.map((h) => h.type)).toStrictEqual(
				expect.arrayContaining([
					'init',
					'setData',
					'setSeries',
					'setLegend',
					'setCursor',
					'destroy',
				]),
			);
		});
	});

	it('measures focus from the cursor, except under an overlay', () => {
		const config = createConfigMock();
		render(React.createElement(TooltipPlugin, { config, render: () => null }));
		const plot = createFakePlot();
		act(() => getHandler(config, 'init')(plot));
		const distance = (): number | undefined =>
			config.getCursorConfig().focus?.dist?.(plot, 1, 0, 10, 25);
		expect(distance()).toBe(15);

		act(() => {
			config.addHitResolver({
				priority: HitPriority.Overlay,
				resolve: () => ({ kind: 'mark', key: 'mark:a', data: null }),
			});
		});

		expect(distance()).toBe(Infinity);
	});

	it("keeps the chart's own focus proximity", () => {
		const config = createConfigMock();
		config.setCursor({ focus: { prox: -1 } });

		render(React.createElement(TooltipPlugin, { config, render: () => null }));

		expect(config.getCursorConfig().focus?.prox).toBe(-1);
	});

	describe('tooltip rendering', () => {
		it('renders contents into a portal on document.body when hover is active', () => {
			const config = createConfigMock();
			const renderTooltip = jest.fn(() =>
				React.createElement('div', null, 'tooltip-body'),
			);

			renderAndActivateHover(config, renderTooltip);

			expect(renderTooltip).toHaveBeenCalledWith(
				expect.objectContaining({
					seriesIndex: 1,
					isPinned: false,
					hit: { kind: 'series', key: 'series:1', data: { seriesIndex: 1 } },
				}),
			);
			expect(screen.getByText('tooltip-body')).toBeInTheDocument();
			// oxlint-disable-next-line signoz/no-dom-node-access -- checks the portal mounts directly under document.body
			expect(container().parentElement).toBe(document.body);
		});

		it('renders live: a prop change reaches the open tooltip', () => {
			const config = createConfigMock();
			const { rerender } = render(
				React.createElement(TooltipPlugin, {
					config,
					render: () => React.createElement('div', null, 'first'),
					syncMode: DashboardCursorSync.None,
				}),
			);
			const fakePlot = createFakePlot();
			act(() => {
				getHandler(config, 'init')(fakePlot);
				getHandler(config, 'setSeries')(fakePlot, 1, { focus: true });
			});
			expect(screen.getByText('first')).toBeInTheDocument();

			rerender(
				React.createElement(TooltipPlugin, {
					config,
					render: () => React.createElement('div', null, 'second'),
					syncMode: DashboardCursorSync.None,
				}),
			);
			expect(screen.getByText('second')).toBeInTheDocument();
		});

		it('moves tooltip portal root to fullscreen element and back on exit', async () => {
			const config = createConfigMock();
			let mockedFullscreenElement: Element | null = null;
			const originalDescriptor = Object.getOwnPropertyDescriptor(
				Document.prototype,
				'fullscreenElement',
			);
			Object.defineProperty(Document.prototype, 'fullscreenElement', {
				configurable: true,
				get: () => mockedFullscreenElement,
			});

			renderAndActivateHover(config);
			// oxlint-disable-next-line signoz/no-dom-node-access -- checks the portal mounts directly under document.body
			expect(container().parentElement).toBe(document.body);

			const fullscreenRoot = document.createElement('div');
			document.body.append(fullscreenRoot);

			act(() => {
				mockedFullscreenElement = fullscreenRoot;
				document.dispatchEvent(new Event('fullscreenchange'));
			});
			await waitFor(() => {
				expect(fullscreenRoot).toContainElement(container());
			});

			act(() => {
				mockedFullscreenElement = null;
				document.dispatchEvent(new Event('fullscreenchange'));
			});
			await waitFor(() => {
				// oxlint-disable-next-line signoz/no-dom-node-access -- checks the portal mounts directly under document.body
				expect(container().parentElement).toBe(document.body);
			});

			if (originalDescriptor) {
				Object.defineProperty(
					Document.prototype,
					'fullscreenElement',
					originalDescriptor,
				);
			}
			fullscreenRoot.remove();
		});
	});

	describe('hover grace', () => {
		it('hides on a focus gap but keeps the last body mounted for the delayed fade', () => {
			const config = createConfigMock();
			const fakePlot = renderAndActivateHover(config);
			expect(container().getAttribute('aria-hidden')).toBe('false');

			act(() => {
				fakePlot.cursor.left = -10;
				fakePlot.cursor.top = -10;
				getHandler(config, 'setSeries')(fakePlot, null, { focus: true });
				getHandler(config, 'setCursor')(fakePlot);
			});
			expect(container().getAttribute('aria-hidden')).toBe('true');
			expect(screen.getByText('tooltip-body')).toBeInTheDocument();
		});
	});

	describe('pin behaviour', () => {
		it('pins with the pin key while hovering and locks the uPlot cursor', async () => {
			const config = createConfigMock();
			const fakePlot = renderAndActivateHover(config, undefined, {
				canPinTooltip: true,
			});
			expect(container().dataset.pinned).toBe('false');

			await pressKey(DEFAULT_PIN_TOOLTIP_KEY);

			expect(container().dataset.pinned).toBe('true');
			expect(fakePlot.cursor._lock).toBe(true);
		});

		it('renders pinnedTooltipElement after pinning and hides hover content', async () => {
			const config = createConfigMock();
			const pinnedTooltipElement = jest.fn(() =>
				React.createElement('div', null, 'pinned-tooltip'),
			);
			renderAndActivateHover(
				config,
				() => React.createElement('div', null, 'hover-tooltip'),
				{ canPinTooltip: true, pinnedTooltipElement },
			);
			expect(screen.getByText('hover-tooltip')).toBeInTheDocument();

			await pressKey(DEFAULT_PIN_TOOLTIP_KEY);

			expect(pinnedTooltipElement).toHaveBeenCalledWith(
				expect.objectContaining({
					focusedSeries: expect.objectContaining({ seriesIndex: 1 }),
				}),
			);
			expect(screen.getByText('pinned-tooltip')).toBeInTheDocument();
			expect(screen.queryByText('hover-tooltip')).not.toBeInTheDocument();
		});

		it('dismisses a pinned tooltip via the dismiss callback', async () => {
			const config = createConfigMock();
			const fakePlot = await renderPinned(config, {
				render: (args: TooltipRenderArgs) =>
					React.createElement(
						'button',
						{
							type: 'button',
							onClick: args.dismiss,
							'data-testid': 'tooltip-dismiss',
						},
						'Dismiss',
					),
			});

			const user = userEvent.setup(NO_DELAY_USER_EVENT);
			await user.click(await screen.findByTestId('tooltip-dismiss'));

			await waitFor(() => {
				expect(container().getAttribute('aria-hidden')).toBe('true');
				expect(container().dataset.pinned).toBe('false');
				expect(container().textContent).toBe('');
			});
			expect(fakePlot.setCursor).toHaveBeenCalledWith({ left: -10, top: -10 });
			expect(fakePlot.cursor._lock).toBe(false);
		});

		it('drops the pin when the underlying data changes, back to a live hover', async () => {
			const config = createConfigMock();
			const fakePlot = await renderPinned(config);

			act(() => {
				getHandler(config, 'setData')(fakePlot);
			});

			expect(container().dataset.pinned).toBe('false');
			expect(fakePlot.cursor._lock).toBe(false);
			expect(screen.getByText('tooltip-body')).toBeInTheDocument();
		});

		it('unpins the tooltip on outside mousedown, but not inside another pinned tooltip', async () => {
			jest.useFakeTimers();
			const config = createConfigMock();
			await renderPinned(config);

			const other = document.createElement('div');
			other.dataset.pinned = 'true';
			document.body.append(other);
			act(() => {
				other.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
			});
			expect(container().dataset.pinned).toBe('true');

			act(() => {
				document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
			});
			expect(container().dataset.pinned).toBe('false');
			act(() => {
				jest.runAllTimers();
			});
			expect(container().getAttribute('aria-hidden')).toBe('true');

			other.remove();
			jest.useRealTimers();
		});

		it('unpins on Escape', async () => {
			await renderPinned(createConfigMock());
			await pressKey('Escape');
			expect(container().dataset.pinned).toBe('false');
		});

		it('unpins on a second press of the pin key', async () => {
			await renderPinned(createConfigMock());
			await pressKey(DEFAULT_PIN_TOOLTIP_KEY);
			expect(container().dataset.pinned).toBe('false');
		});

		it('leaves an unpinned tooltip alone on Escape and on other keys', async () => {
			const config = createConfigMock();
			renderAndActivateHover(config, undefined, { canPinTooltip: true });
			await pressKey('Escape');
			await pressKey('ArrowDown');
			expect(container().dataset.pinned).toBe('false');
			expect(screen.getByText('tooltip-body')).toBeInTheDocument();
		});

		it('ignores the pin key typed into a field', () => {
			const config = createConfigMock();
			renderAndActivateHover(config, undefined, { canPinTooltip: true });
			const input = document.createElement('input');
			document.body.append(input);

			act(() => {
				input.dispatchEvent(
					new KeyboardEvent('keydown', {
						key: DEFAULT_PIN_TOOLTIP_KEY,
						bubbles: true,
					}),
				);
			});

			expect(container().dataset.pinned).toBe('false');
			input.remove();
		});
	});

	describe('pin on click', () => {
		it('pins on a click shouldPinOnClick accepts, instead of calling onClick', () => {
			const config = createConfigMock();
			const onClick = jest.fn();
			const shouldPinOnClick = jest.fn(() => true);
			const fakePlot = renderAndActivateHover(config, undefined, {
				canPinTooltip: true,
				onClick,
				shouldPinOnClick,
			});

			act(() => {
				fakePlot.over.dispatchEvent(new MouseEvent('click', { bubbles: true }));
			});

			expect(container().dataset.pinned).toBe('true');
			expect(shouldPinOnClick).toHaveBeenCalledTimes(1);
			expect(onClick).not.toHaveBeenCalled();
		});

		it('calls onClick for a click shouldPinOnClick declines, with the click data', () => {
			const config = createConfigMock();
			const onClick = jest.fn() as jest.MockedFunction<
				NonNullable<TooltipPluginProps['onClick']>
			>;
			const fakePlot = renderAndActivateHover(config, undefined, {
				canPinTooltip: true,
				onClick,
				shouldPinOnClick: () => false,
			});

			act(() => {
				fakePlot.over.dispatchEvent(new MouseEvent('click', { bubbles: true }));
			});

			expect(onClick).toHaveBeenCalledTimes(1);
			expect(onClick.mock.calls[0][0]).toMatchObject({
				mouseX: 50,
				mouseY: 50,
				focusedSeries: { seriesIndex: 1, seriesName: 'a', color: '#f00' },
			});
			expect(container().dataset.pinned).toBe('false');
		});
	});

	describe('keyboard pin edge cases', () => {
		it('does not pin when the cursor is off the plot', async () => {
			const config = createConfigMock();
			render(
				React.createElement(TooltipPlugin, {
					config,
					render: () => React.createElement('div', null, 'tooltip-body'),
					syncMode: DashboardCursorSync.None,
					canPinTooltip: true,
				}),
			);
			const fakePlot = createFakePlot();
			fakePlot.cursor.left = -1;
			fakePlot.cursor.top = -1;

			act(() => {
				getHandler(config, 'init')(fakePlot);
				getHandler(config, 'setSeries')(fakePlot, 1, { focus: true });
			});
			await pressKey(DEFAULT_PIN_TOOLTIP_KEY);

			expect(container().dataset.pinned).toBe('false');
			expect(container().getAttribute('aria-hidden')).toBe('true');
		});

		it('does not pin when nothing is hovered', async () => {
			const config = createConfigMock();
			render(
				React.createElement(TooltipPlugin, {
					config,
					render: () => React.createElement('div', null, 'tooltip-body'),
					syncMode: DashboardCursorSync.None,
					canPinTooltip: true,
				}),
			);
			act(() => {
				getHandler(config, 'init')(createFakePlot());
			});
			await pressKey(DEFAULT_PIN_TOOLTIP_KEY);

			expect(container().dataset.pinned).toBe('false');
			expect(container().getAttribute('aria-hidden')).toBe('true');
		});

		it('only pins on the configured pinKey', async () => {
			const config = createConfigMock();
			renderAndActivateHover(config, undefined, {
				canPinTooltip: true,
				pinKey: 'p',
			});
			await pressKey('l');
			expect(container().dataset.pinned).toBe('false');
			await pressKey('p');
			expect(container().dataset.pinned).toBe('true');
		});

		it('does not register a keydown listener when canPinTooltip is false', () => {
			const config = createConfigMock();
			const addSpy = jest.spyOn(document, 'addEventListener');
			render(
				React.createElement(TooltipPlugin, {
					config,
					render: () => null,
					syncMode: DashboardCursorSync.None,
					canPinTooltip: false,
				}),
			);
			expect(
				addSpy.mock.calls.filter(([type]) => type === 'keydown'),
			).toHaveLength(0);
		});

		it('removes the keydown pin listener on unmount', () => {
			const config = createConfigMock();
			const addSpy = jest.spyOn(document, 'addEventListener');
			const removeSpy = jest.spyOn(document, 'removeEventListener');
			const { unmount } = render(
				React.createElement(TooltipPlugin, {
					config,
					render: () => null,
					syncMode: DashboardCursorSync.None,
					canPinTooltip: true,
				}),
			);
			const pinListenerCall = addSpy.mock.calls.find(
				([type]) => type === 'keydown',
			);
			expect(pinListenerCall).toBeDefined();
			if (!pinListenerCall) {
				return;
			}
			const [, pinListener, pinOptions] = pinListenerCall;

			unmount();

			expect(removeSpy).toHaveBeenCalledWith('keydown', pinListener, pinOptions);
		});
	});

	describe('cursor sync', () => {
		function renderSynced(
			syncMode: DashboardCursorSync,
			time = true,
		): ConfigMock {
			const config = createConfigMock();
			config.addScale({ scaleKey: 'x', time });
			render(
				React.createElement(TooltipPlugin, {
					config,
					render: () => null,
					syncMode,
					syncKey: 'dashboard-sync',
				}),
			);
			return config;
		}

		it('enables uPlot cursor sync on x-axis only when mode is Tooltip', () => {
			expect(syncOptions(renderSynced(DashboardCursorSync.Tooltip))).toMatchObject(
				{
					key: 'dashboard-sync',
					scales: ['x', null],
				},
			);
		});

		it('enables uPlot cursor sync on both axes when mode is Crosshair', () => {
			expect(
				syncOptions(renderSynced(DashboardCursorSync.Crosshair)),
			).toMatchObject({ key: 'dashboard-sync', scales: ['x', 'y'] });
		});

		it('does not enable cursor sync when mode is None or the x scale is not time', () => {
			expect(syncOptions(renderSynced(DashboardCursorSync.None))).toBeUndefined();
			expect(
				syncOptions(renderSynced(DashboardCursorSync.Tooltip, false)),
			).toBeUndefined();
		});

		it('attaches to a plot that already exists', () => {
			const config = createConfigMock();
			const fakePlot = createFakePlot();
			render(
				React.createElement(
					PlotContextProvider,
					null,
					React.createElement(LatePlot, { plot: fakePlot }),
					React.createElement(TooltipPlugin, {
						config,
						render: () => React.createElement('div', null, 'tooltip-body'),
						syncMode: DashboardCursorSync.None,
					}),
				),
			);
			act(() => {
				getHandler(config, 'setSeries')(fakePlot, 1, { focus: true });
			});
			expect(screen.getByText('tooltip-body')).toBeInTheDocument();
		});

		it('does not pin a crosshair-synced chart with the pin key', async () => {
			const config = createConfigMock();
			config.addScale({ scaleKey: 'x', time: true });
			render(
				React.createElement(TooltipPlugin, {
					config,
					render: () => React.createElement('div', null, 'tooltip-body'),
					syncMode: DashboardCursorSync.Crosshair,
					canPinTooltip: true,
				}),
			);
			const source = createFakePlot();
			const receiver = createFakePlot();
			receiver.cursor.event = undefined;
			act(() => {
				getHandler(config, 'init')(receiver);
				syncOptions(config)?.filters?.sub?.('mousemove', source, 0, 0, 0, 0, 0);
				getHandler(config, 'setCursor')(receiver);
			});
			await pressKey(DEFAULT_PIN_TOOLTIP_KEY);

			expect(container().dataset.pinned).toBe('false');
		});

		it('hides a synced hover unless the mode is Tooltip and the receiver has a match', () => {
			const config = renderSynced(DashboardCursorSync.Crosshair);
			const fakePlot = createFakePlot();
			fakePlot.cursor.event = undefined;
			act(() => {
				getHandler(config, 'init')(fakePlot);
				getHandler(config, 'setCursor')(fakePlot);
			});
			expect(container().getAttribute('aria-hidden')).toBe('true');
		});
	});

	describe('cleanup on unmount', () => {
		it('removes the window listeners and the plugin', () => {
			const config = createConfigMock();
			const addSpy = jest.spyOn(window, 'addEventListener');
			const removeSpy = jest.spyOn(window, 'removeEventListener');

			const { unmount } = render(
				React.createElement(TooltipPlugin, {
					config,
					render: () => null,
					syncMode: DashboardCursorSync.None,
				}),
			);
			const resizeCall = addSpy.mock.calls.find(
				([type]) => type === ('resize' as keyof WindowEventMap),
			);
			const scrollCall = addSpy.mock.calls.find(
				([type]) => type === ('scroll' as keyof WindowEventMap),
			);
			expect(resizeCall).toBeDefined();
			expect(scrollCall).toBeDefined();

			unmount();

			config.removeCallbacks.forEach((removeFn) => {
				expect(removeFn).toHaveBeenCalledTimes(1);
			});
			expect(removeSpy).toHaveBeenCalledWith('resize', resizeCall?.[1]);
			expect(removeSpy).toHaveBeenCalledWith(
				'scroll',
				scrollCall?.[1],
				scrollCall?.[2],
			);
		});
	});
});
