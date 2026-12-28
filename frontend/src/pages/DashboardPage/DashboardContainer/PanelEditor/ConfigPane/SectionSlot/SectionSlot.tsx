import { type ReactNode, useCallback, useRef, useState } from 'react';
import type { DashboardtypesPanelSpecDTO } from 'api/generated/services/sigNoz.schemas';
import {
	type PanelAxesSlice,
	type PanelFormattingSlice,
	SECTION_METADATA,
	type SectionConfig,
	SectionKind,
} from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import type { SeededPluginSpec } from 'pages/DashboardPage/DashboardContainer/Panels/utils/buildPluginSpec';
import { getPluginSlice } from 'pages/DashboardPage/DashboardContainer/Panels/utils/pluginSlice';
import { getTableColumnKeys } from 'pages/DashboardPage/DashboardContainer/Panels/utils/getTableColumnKeys';

import type { SectionEditorContext } from '../sectionContext';
import { getSectionDefault, resolveSectionEditor } from '../sectionRegistry';
import { getChartQueryViews } from '../sections/ChartAppearanceSection/chartQueryViews';
import SettingsSection from '../SettingsSection/SettingsSection';
import { isDifferent } from '../utils/changes';
import { notifyDroppedThresholds } from '../utils/droppedThresholds';
import {
	getScatterAxisColumnNames,
	getScatterAxisColumnUnits,
} from '../utils/scatterAxisColumns';
import { getSizeColumnLabel } from '../utils/sizeColumnLabel';
import SectionHeaderQuickAdd from './SectionHeaderQuickAdd';

export type SectionSlotProps = {
	config: SectionConfig;
	spec: DashboardtypesPanelSpecDTO;
	/** Last saved spec; a section whose slice differs from it is marked changed. */
	savedSpec: DashboardtypesPanelSpecDTO;
	onChangeSpec: (next: DashboardtypesPanelSpecDTO) => void;
	/** The kind's seeded plugin spec (`buildPluginSpec`). */
	defaults: SeededPluginSpec;
	/** Renders the editor alone, for a section promoted into the Panel Details fields. */
	bare?: boolean;
	defaultOpen?: boolean;
} & Omit<SectionEditorContext, 'yAxisUnit' | 'registerHeaderAction'>;

// Per-section header content; `trigger` expands the section and runs the editor's handler.
const SECTION_HEADER_SLOT: Partial<
	Record<SectionKind, (trigger: () => void) => ReactNode>
> = {
	[SectionKind.Thresholds]: (trigger): ReactNode => (
		<SectionHeaderQuickAdd
			action={{
				label: 'Add Threshold',
				testId: 'panel-editor-v2-add-threshold-header',
			}}
			onClick={trigger}
		/>
	),
	[SectionKind.ContextLinks]: (trigger): ReactNode => (
		<SectionHeaderQuickAdd
			action={{
				label: 'Add Context Link',
				testId: 'panel-editor-v2-add-link-header',
			}}
			onClick={trigger}
		/>
	),
};

function isNewSection(config: SectionConfig): boolean {
	switch (config.kind) {
		case SectionKind.Axes:
			return !!config.controls.secondary;
		case SectionKind.ChartAppearance:
			return !!config.controls.queries;
		default:
			return false;
	}
}

/**
 * Renders one configuration section: its collapsible wrapper plus the registered editor
 * for `config.kind`. Renders nothing when the kind has no editor yet.
 */
function SectionSlot({
	config,
	spec,
	savedSpec,
	onChangeSpec,
	defaults,
	bare,
	defaultOpen,
	legendSeries,
	tableColumns,
	groupColumns,
	signal,
	panelKind,
	onChangePanelKind,
	originalPanelKind,
	queryType,
	stepInterval,
	metricUnit,
	geoMapPlacement,
	onEditAxis,
	onEditQueryAppearance,
}: SectionSlotProps): JSX.Element | null {
	const editor = resolveSectionEditor(config.kind);
	// Controlled so the header slot can expand on click; list sections open when populated.
	const [open, setOpen] = useState(() => {
		if (
			defaultOpen ||
			config.kind === SectionKind.Visualization ||
			config.kind === SectionKind.Dimensions ||
			config.kind === SectionKind.Location
		) {
			return true;
		}
		const value = editor?.get(spec);
		return Array.isArray(value) && value.length > 0;
	});
	// The editor mounts only while open, so a collapsed-click defers the handler until it registers.
	const actionHandlerRef = useRef<(() => void) | null>(null);
	const pendingActionRef = useRef(false);

	const registerHeaderAction = useCallback(
		(handler: (() => void) | null): void => {
			actionHandlerRef.current = handler;
			if (handler && pendingActionRef.current) {
				pendingActionRef.current = false;
				handler();
			}
		},
		[],
	);

	const triggerHeaderAction = useCallback((): void => {
		setOpen(true);
		if (actionHandlerRef.current) {
			actionHandlerRef.current();
		} else {
			pendingActionRef.current = true;
		}
	}, []);

	const handleChange = useCallback(
		(next: unknown): void => {
			if (!editor) {
				return;
			}
			const nextSpec = editor.update(spec, next);
			onChangeSpec(nextSpec);
			if (config.kind === SectionKind.Axes) {
				notifyDroppedThresholds(spec, nextSpec);
			}
		},
		[editor, spec, onChangeSpec, config.kind],
	);

	if (config.isHidden?.(spec)) {
		return null;
	}

	if (!editor) {
		return null;
	}

	const { title } = SECTION_METADATA[config.kind];
	const { Component, get } = editor;
	const value = get(spec);
	const defaultValue = getSectionDefault(editor, spec, defaults);
	const savedValue = get(savedSpec);
	// Atomic sections carry no `controls`; controlled ones do.
	const controls = 'controls' in config ? config.controls : undefined;
	// Forwarded to editors that scope to the panel's unit (e.g. the thresholds unit picker).
	const yAxisUnit = getPluginSlice<PanelFormattingSlice>(
		spec,
		'formatting',
	)?.unit;

	const axes = getPluginSlice<PanelAxesSlice>(spec, 'axes');

	const headerSlot = SECTION_HEADER_SLOT[config.kind]?.(triggerHeaderAction);

	const context: SectionEditorContext = {
		legendSeries,
		yAxisUnit,
		tableColumns,
		groupColumns,
		sizeColumnLabel: getSizeColumnLabel(spec, tableColumns),
		axisColumnNames: getScatterAxisColumnNames(spec, tableColumns),
		axisColumnUnits: getScatterAxisColumnUnits(spec, tableColumns),
		valueColumnKeys: getTableColumnKeys(spec.queries ?? []),
		primaryAxisLabel: axes?.label,
		secondaryAxes: axes?.secondary,
		onEditAxis,
		chartQueries:
			config.kind === SectionKind.ChartAppearance
				? getChartQueryViews({
						spec,
						controls: config.controls.queries,
						legendSeries,
					})
				: undefined,
		onEditQueryAppearance,
		signal,
		panelKind,
		onChangePanelKind,
		originalPanelKind,
		queryType,
		stepInterval,
		metricUnit,
		geoMapPlacement,
	};

	const editorElement = (
		<Component
			value={value}
			defaultValue={defaultValue}
			savedValue={savedValue}
			controls={controls}
			onChange={handleChange}
			{...context}
			registerHeaderAction={registerHeaderAction}
		/>
	);

	if (bare) {
		return editorElement;
	}

	return (
		<SettingsSection
			title={title}
			isNew={isNewSection(config)}
			changed={isDifferent(value, savedValue)}
			open={open}
			onOpenChange={setOpen}
			headerSlot={headerSlot}
		>
			{editorElement}
		</SettingsSection>
	);
}

export default SectionSlot;
