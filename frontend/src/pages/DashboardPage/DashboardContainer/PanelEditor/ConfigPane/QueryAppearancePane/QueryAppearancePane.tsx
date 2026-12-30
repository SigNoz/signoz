import { useCallback, useState } from 'react';
import {
	type PanelChartAppearanceSlice,
	type SectionConfig,
	SectionKind,
} from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import { getQueryOverride } from 'pages/DashboardPage/DashboardContainer/Panels/utils/chartAppearance/resolveSeriesAppearance';
import { isEqual } from 'lodash-es';

import QueryLetter from '../controls/QueryLetter/QueryLetter';
import ResetButton from '../controls/ResetButton/ResetButton';
import EditPane from '../EditPane/EditPane';
import { SECTION_REGISTRY } from '../sectionRegistry';
import ChartAppearanceFields from '../sections/ChartAppearanceSection/ChartAppearanceFields';
import type { ChartQueryView } from '../sections/ChartAppearanceSection/types';
import { useQueryOverride } from '../sections/ChartAppearanceSection/useQueryOverride';
import type { SectionSlotProps } from '../SectionSlot/SectionSlot';

import styles from './QueryAppearancePane.module.scss';

const editor = SECTION_REGISTRY[SectionKind.ChartAppearance];

interface QueryAppearancePaneProps {
	query: ChartQueryView;
	/** The kind's declared sections, whose Chart appearance controls gate the fields. */
	sections: SectionConfig[];
	slotProps: Pick<SectionSlotProps, 'spec' | 'onChangeSpec' | 'stepInterval'>;
	/** Moves on to the look all queries share, keeping the edits. */
	onEditAll: () => void;
	onSave: () => void;
	onDiscard: () => void;
}

/** One query's own chart appearance; what it doesn't set follows the panel. */
function QueryAppearancePane({
	query,
	sections,
	slotProps: { spec, onChangeSpec, stepInterval },
	onEditAll,
	onSave,
	onDiscard,
}: QueryAppearancePaneProps): JSX.Element | null {
	const appearance = editor?.get(spec) ?? {};
	const [openedOverride] = useState(() => getQueryOverride(appearance, query));
	const handleChange = useCallback(
		(next: PanelChartAppearanceSlice): void => {
			if (editor) {
				onChangeSpec(editor.update(spec, next));
			}
		},
		[spec, onChangeSpec],
	);
	const { effective, isCustomized, getFieldStatus, setFields, resetAll } =
		useQueryOverride({ appearance, query, onChange: handleChange });

	const config = sections.find(
		(section) => section.kind === SectionKind.ChartAppearance,
	);
	if (config?.kind !== SectionKind.ChartAppearance) {
		return null;
	}

	return (
		<EditPane
			testId="query-appearance-pane"
			title={query.name}
			marker={<QueryLetter queryName={query.queryName} />}
			isChanged={
				!isEqual(getQueryOverride(appearance, query) ?? {}, openedOverride ?? {})
			}
			discardMessage="Your unsaved edits to this query's appearance will be lost."
			onSave={onSave}
			onDiscard={onDiscard}
		>
			<div className={styles.form}>
				<div className={styles.intro}>
					<span>
						Changes here affect only this query. The rest follows the panel default.
					</span>
					{isCustomized && (
						<ResetButton
							testId="query-appearance-reset-all"
							label="Reset all"
							onClick={resetAll}
						/>
					)}
				</div>
				<ChartAppearanceFields
					value={effective}
					controls={config.controls}
					getFieldStatus={getFieldStatus}
					stackHelp={
						<>
							Set for the whole stack, so the filled areas meet without holes.{' '}
							<ResetButton
								testId="query-appearance-edit-panel"
								label="Change it for all queries"
								onClick={onEditAll}
							/>
						</>
					}
					onChange={setFields}
					stepInterval={stepInterval}
				/>
			</div>
		</EditPane>
	);
}

export default QueryAppearancePane;
