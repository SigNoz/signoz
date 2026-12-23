import { useCallback, useEffect, useState } from 'react';
import { Tabs } from 'antd';
import logEvent from 'api/common/logEvent';
import { useConfirmableAction } from 'hooks/useConfirmableAction';

import AttributeMappingActions from './components/AttributeMappingActions/AttributeMappingActions';
import AttributeMappingsTab from './AttributeMappingsTab/AttributeMappingsTab';
import DiscardChangesDialog from './components/DiscardChangesDialog/DiscardChangesDialog';
import GroupFormDrawer from './components/GroupFormDrawer/GroupFormDrawer';
import styles from './LLMObservabilityAttributeMapping.module.scss';
import TestTab from './TestTab/TestTab';
import { useAttributeMappingAssistantContext } from './hooks/useAttributeMappingAssistantContext';
import { useAttributeMappingEditor } from './hooks/useAttributeMappingEditor';
import { useGroupAssistantPath } from './hooks/useGroupAssistantPath';
import { useGroupFormDrawer } from './components/GroupFormDrawer/hooks/useGroupFormDrawer';
import { useTestSpanMapper } from './TestTab/useTestSpanMapper';

const MAPPINGS_TAB_KEY = 'attribute-mappings';
const TEST_TAB_KEY = 'test';

/** The open tab as the assistant knows it; its keys can't hold a hyphen. */
const TAB_CONTEXT_KEYS: Record<string, string> = {
	[MAPPINGS_TAB_KEY]: 'attribute_mappings',
	[TEST_TAB_KEY]: 'test',
};

function LLMObservabilityAttributeMapping(): JSX.Element {
	const editor = useAttributeMappingEditor();
	const groupDrawer = useGroupFormDrawer();
	const spanTest = useTestSpanMapper(editor.snapshot, editor.groups);
	const [activeTab, setActiveTab] = useState(MAPPINGS_TAB_KEY);

	useAttributeMappingAssistantContext({
		tab: TAB_CONTEXT_KEYS[activeTab],
		isDirty: editor.isDirty,
	});
	useGroupAssistantPath({
		isOpen: groupDrawer.isOpen,
		groups: editor.groups,
		draft: groupDrawer.draft,
	});

	useEffect(() => {
		void logEvent('AI Observability Attribute Mapping: Page visited', {});
	}, []);

	const { discard } = editor;
	// Discarding wipes the whole working copy, so gate it behind a confirm
	// prompt rather than firing straight from the button.
	const discardConfirm = useConfirmableAction(
		useCallback(async (): Promise<void> => {
			discard();
		}, [discard]),
	);

	const handleGroupSave = useCallback((): void => {
		editor.upsertGroup(groupDrawer.draft);
		groupDrawer.close();
	}, [editor, groupDrawer]);

	const tabItems = [
		{
			key: MAPPINGS_TAB_KEY,
			label: 'Attribute Mappings',
			children: (
				<AttributeMappingsTab
					editor={editor}
					onEditGroup={groupDrawer.openForEdit}
					onAddGroup={groupDrawer.openForAdd}
				/>
			),
		},
		{
			key: TEST_TAB_KEY,
			label: 'Test',
			children: <TestTab spanTest={spanTest} />,
		},
	];

	return (
		<div
			className={styles.llmObservabilityAttributeMapping}
			data-testid="llm-observability-attribute-mapping-page"
		>
			{editor.saveError && (
				<div className={styles.pageError} role="alert">
					{editor.saveError}
				</div>
			)}

			<Tabs
				activeKey={activeTab}
				onChange={setActiveTab}
				items={tabItems}
				tabBarExtraContent={
					<AttributeMappingActions
						isDirty={editor.isDirty}
						isSaving={editor.isSaving}
						onDiscard={discardConfirm.request}
						onSave={editor.save}
					/>
				}
			/>
			{groupDrawer.isOpen && (
				<GroupFormDrawer
					isOpen={groupDrawer.isOpen}
					mode={groupDrawer.mode}
					draft={groupDrawer.draft}
					setDraft={groupDrawer.setDraft}
					onClose={groupDrawer.close}
					onSave={handleGroupSave}
				/>
			)}
			<DiscardChangesDialog
				open={discardConfirm.open}
				onConfirm={discardConfirm.confirm}
				onCancel={discardConfirm.cancel}
			/>
		</div>
	);
}

export default LLMObservabilityAttributeMapping;
