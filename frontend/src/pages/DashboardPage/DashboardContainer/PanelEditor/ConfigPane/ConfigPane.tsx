import { useCallback, useEffect, useMemo } from 'react';
import { Input } from 'antd';
import cx from 'classnames';
import { Typography } from '@signozhq/ui/typography';
import type {
	DashboardtypesPanelDTO,
	DashboardtypesPanelSpecDTO,
} from 'api/generated/services/sigNoz.schemas';
import { getPanelDefinition } from 'pages/DashboardPage/DashboardContainer/Panels/registry';
import { SectionKind } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import { getSupportedSignals } from 'pages/DashboardPage/DashboardContainer/Panels/capabilities';
import { buildPluginSpec } from 'pages/DashboardPage/DashboardContainer/Panels/utils/buildPluginSpec';
import { resolveSignal } from 'pages/DashboardPage/DashboardContainer/Panels/utils/getBuilderQueries';
import type { EQueryType } from 'types/common/dashboard';

import type { LegendSeries } from 'pages/DashboardPage/DashboardContainer/Panels/utils/legendSeries';
import type { GeoMapPlacement } from 'pages/DashboardPage/DashboardContainer/Panels/kinds/GeoMapPanel/types';

import type { TableColumnOption } from '../hooks/useTableColumns';
import AxisPane from './AxisPane/AxisPane';
import { useAxisPane } from './AxisPane/useAxisPane';
import ConfigActions from './ConfigActions/ConfigActions';
import PanelTitleInput from './PanelTitleInput/PanelTitleInput';
import DefaultAppearancePane from './QueryAppearancePane/DefaultAppearancePane';
import QueryAppearancePane from './QueryAppearancePane/QueryAppearancePane';
import { useQueryAppearancePane } from './QueryAppearancePane/useQueryAppearancePane';
import { DEFAULT_APPEARANCE_KEY } from './sections/ChartAppearanceSection/constants';
import SectionSlot from './SectionSlot/SectionSlot';
import { APPEARANCE_OPEN_REASON, AXIS_OPEN_REASON } from './constants';

import styles from './ConfigPane.module.scss';
import { PanelKind } from '../../Panels/types/panelKind';

interface ConfigPaneProps {
	/** The panel spec — the single editing surface (title/description + section slices). */
	spec: DashboardtypesPanelSpecDTO;
	/** Last saved spec, the baseline for each section's changed marker. */
	savedSpec: DashboardtypesPanelSpecDTO;
	onChangeSpec: (next: DashboardtypesPanelSpecDTO) => void;
	/** Switch the panel to another visualization kind. */
	onChangePanelKind: (kind: PanelKind) => void;
	originalPanelKind?: PanelKind;
	/**
	 * Active query type from the query-builder provider (the selected tab). Drives which
	 * panel types the visualization switcher disables — read from the provider, not the
	 * spec, because a new panel's spec has no query until staged.
	 */
	queryType: EQueryType;
	/** Panel's resolved series, provided to sections that need them (legend colors). */
	legendSeries: LegendSeries[];
	/** Table panel's resolved value columns, for the table-only editors. */
	tableColumns: TableColumnOption[];
	/** Group-by columns of the joined scalar result. */
	groupColumns?: string[];
	/** Query step interval (seconds), for the chart-appearance span-gaps floor. */
	stepInterval?: number;
	/**
	 * The draft panel and its id — the "Actions" group seeds cross-page links
	 * (Create alert) from the current query.
	 */
	panel: DashboardtypesPanelDTO;
	panelId: string;
	/** Unit the selected metric was sent with; drives the unit selector's mismatch warning. */
	metricUnit?: string;
	geoMapPlacement?: GeoMapPlacement;
	/** Why the panel can't be saved while an edit pane is open; unset once it can. */
	onSaveBlockedChange?: (reason: string | undefined) => void;
}

/**
 * Right-hand configuration pane. Renders the always-present general fields (title +
 * description) followed by the panel kind's configuration sections (Formatting, Axes,
 * …). The section list is declared per kind (`PanelDefinition.sections`) and rendered
 * generically via the section registry — only sections with a built editor appear.
 */
function ConfigPane({
	spec,
	savedSpec,
	onChangeSpec,
	onChangePanelKind,
	originalPanelKind,
	queryType,
	legendSeries,
	tableColumns,
	groupColumns,
	stepInterval,
	panel,
	panelId,
	metricUnit,
	geoMapPlacement,
	onSaveBlockedChange,
}: ConfigPaneProps): JSX.Element {
	const panelKind = spec.plugin.kind;
	const definition = getPanelDefinition(panelKind);
	// The header toggle belongs with the title and description it hides, so the kind's
	// declaration still gates it but it renders above, out of the display options.
	const headerSection = definition.sections.find(
		(config) => config.kind === SectionKind.PanelHeader,
	);
	const sections = definition.sections.filter(
		(config) => config.kind !== SectionKind.PanelHeader,
	);

	const defaults = useMemo(
		() => buildPluginSpec(definition.sections),
		[definition],
	);

	const signal = resolveSignal(spec.queries, getSupportedSignals(panelKind)[0]);

	const { axisId, openAxis, saveAxis, discardAxis } = useAxisPane({
		spec,
		onChangeSpec,
	});

	const { query, isDefaultAppearance, openQuery, saveQuery, discardQuery } =
		useQueryAppearancePane({ spec, sections, legendSeries, onChangeSpec });
	const openDefaultAppearance = useCallback(
		(): void => openQuery(DEFAULT_APPEARANCE_KEY),
		[openQuery],
	);

	const isAxisOpen = axisId !== null;
	const isAppearanceOpen = isDefaultAppearance || query !== null;
	useEffect(() => {
		if (isAxisOpen) {
			onSaveBlockedChange?.(AXIS_OPEN_REASON);
		} else {
			onSaveBlockedChange?.(isAppearanceOpen ? APPEARANCE_OPEN_REASON : undefined);
		}
	}, [isAxisOpen, isAppearanceOpen, onSaveBlockedChange]);

	const slotProps = {
		spec,
		savedSpec,
		onChangeSpec,
		defaults,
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
		onEditAxis: openAxis,
		onEditQueryAppearance: openQuery,
	};

	// Title/description are just a slice of the spec — edit them through the same
	// onChangeSpec path the sections use, so there's a single editing surface.
	const setDisplayField = (field: 'name' | 'description', value: string): void =>
		onChangeSpec({ ...spec, display: { ...spec.display, [field]: value } });

	return (
		<div className={styles.viewport}>
			<div
				className={cx(styles.config, {
					[styles.away]: isAxisOpen || isAppearanceOpen,
				})}
				data-testid="panel-editor-v2-config"
			>
				<header className={styles.heading}>
					<span className={styles.marker} />
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="inherit"
						as="span"
						textOverflow="wrap"
					>
						Panel Details
					</Typography>
				</header>
				<div className={styles.divider} />

				<div className={styles.group}>
					<div className={styles.field}>
						<Typography
							variant="paragraph"
							size="base"
							weight="regular"
							color="inherit"
							as="span"
							textOverflow="wrap"
						>
							Title
						</Typography>
						<PanelTitleInput
							value={spec.display.name}
							onChange={(value): void => setDisplayField('name', value)}
						/>
					</div>

					<div className={styles.field}>
						<Typography
							variant="paragraph"
							size="base"
							weight="regular"
							color="inherit"
							as="span"
							textOverflow="wrap"
						>
							Description
						</Typography>
						<Input.TextArea
							data-testid="panel-editor-v2-description"
							value={spec.display.description ?? ''}
							placeholder="Add a description"
							rows={3}
							onChange={(e): void => setDisplayField('description', e.target.value)}
						/>
					</div>

					{headerSection && (
						<SectionSlot bare config={headerSection} {...slotProps} />
					)}
				</div>

				{sections.length > 0 && (
					<>
						<div className={styles.divider} />
						<div className={styles.sectionsContainer}>
							<div className={styles.eyebrow}>
								<Typography
									variant="uppercase"
									size="small"
									weight="regular"
									color="secondary"
									as="span"
									textOverflow="visible"
								>
									Display options
								</Typography>
							</div>
							<div className={styles.sections}>
								{sections.map((config) => (
									<SectionSlot key={config.kind} config={config} {...slotProps} />
								))}
							</div>
						</div>
					</>
				)}

				<ConfigActions panel={panel} panelId={panelId} />
			</div>
			{axisId !== null && (
				<AxisPane
					axisId={axisId}
					sections={sections}
					slotProps={slotProps}
					onSave={saveAxis}
					onDiscard={discardAxis}
				/>
			)}
			{isDefaultAppearance && (
				<DefaultAppearancePane
					sections={sections}
					slotProps={slotProps}
					onSave={saveQuery}
					onDiscard={discardQuery}
				/>
			)}
			{query !== null && (
				<QueryAppearancePane
					query={query}
					sections={sections}
					slotProps={slotProps}
					onEditDefault={openDefaultAppearance}
					onSave={saveQuery}
					onDiscard={discardQuery}
				/>
			)}
		</div>
	);
}

export default ConfigPane;
