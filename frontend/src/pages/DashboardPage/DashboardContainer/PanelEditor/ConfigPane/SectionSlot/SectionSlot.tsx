import { type ReactNode, useCallback, useRef, useState } from 'react';
import { toast } from '@signozhq/ui/toast';
import type { DashboardtypesPanelSpecDTO } from 'api/generated/services/sigNoz.schemas';
import {
	type AnyThreshold,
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
import SettingsSection from '../SettingsSection/SettingsSection';
import { isDifferent } from '../utils/changes';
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

const thresholdCount = (spec: DashboardtypesPanelSpecDTO): number =>
	getPluginSlice<AnyThreshold[]>(spec, 'thresholds')?.length ?? 0;

/** Removing an axis can drop its thresholds, which show in another section. */
function notifyDroppedThresholds(count: number): void {
	toast.info(
		count === 1
			? "1 threshold removed: its unit doesn't fit the primary axis"
			: `${count} thresholds removed: their units don't fit the primary axis`,
		{ position: 'top-center' },
	);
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

	if (config.isHidden?.(spec)) {
		return null;
	}

	if (!editor) {
		return null;
	}

	const { title } = SECTION_METADATA[config.kind];
	const { Component, get, update } = editor;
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
			onChange={(next): void => {
				const nextSpec = update(spec, next);
				onChangeSpec(nextSpec);
				const dropped = thresholdCount(spec) - thresholdCount(nextSpec);
				if (config.kind === SectionKind.Axes && dropped > 0) {
					notifyDroppedThresholds(dropped);
				}
			}}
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
			isNew={config.kind === SectionKind.Axes && config.controls.secondary}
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
