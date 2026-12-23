import { useEffect } from 'react';
import { Badge } from '@signozhq/ui/badge';
import { Tabs } from 'antd';
import logEvent from 'api/common/logEvent';
import { useListUnmappedLLMModels } from 'api/generated/services/llmpricingrules';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';

import {
	MODEL_COSTS_TAB,
	type ModelPricingTab,
	UNPRICED_MODELS_TAB,
} from './constants';
import { useModelPricingTab } from './hooks/useModelPricingTab';
import styles from './LLMObservabilityModelPricing.module.scss';
import ModelCostTabPanel from './ModelCostTabPanel';
import UnpricedModelsTab from './UnpricedModelsTab';

/** The open tab as the assistant knows it; its keys can't hold a hyphen. */
const TAB_CONTEXT_KEYS: Record<ModelPricingTab, string> = {
	[MODEL_COSTS_TAB]: 'model_costs',
	[UNPRICED_MODELS_TAB]: 'unpriced_models',
};

function LLMObservabilityModelPricing(): JSX.Element {
	const [activeTab, setActiveTab] = useModelPricingTab();
	useAssistantContext({ tab: TAB_CONTEXT_KEYS[activeTab] });

	// Count powers the tab badge; deduped with the tab's own fetch by react-query.
	const { data } = useListUnmappedLLMModels();
	const unpricedCount = data?.data?.items?.length ?? 0;

	useEffect(() => {
		void logEvent('AI Observability Model Pricing: Page visited', {});
	}, []);

	return (
		<div
			className={styles.llmObservabilityModelPricing}
			data-testid="llm-observability-model-pricing-page"
		>
			<Tabs
				activeKey={activeTab}
				onChange={(key): void => {
					void setActiveTab(key as typeof activeTab);
				}}
				items={[
					{
						key: MODEL_COSTS_TAB,
						label: 'Model Costs',
						children: <ModelCostTabPanel />,
					},
					{
						key: UNPRICED_MODELS_TAB,
						label: (
							<span className={styles.tabLabel} data-testid="unpriced-models-tab">
								Unpriced models
								{unpricedCount > 0 && (
									<Badge color="primary" variant="solid" testId="unpriced-models-count">
										{unpricedCount}
									</Badge>
								)}
							</span>
						),
						children: <UnpricedModelsTab />,
					},
				]}
			/>
		</div>
	);
}

export default LLMObservabilityModelPricing;
