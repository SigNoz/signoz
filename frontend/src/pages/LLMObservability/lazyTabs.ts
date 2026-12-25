import Loadable from 'components/Loadable';

export const OverviewPage = Loadable(
	() => import('container/LLMObservability/Overview/Overview'),
);

export const ExplorerPage = Loadable(
	() => import('container/LLMObservability/Explorer/Explorer'),
);

export const LLMObservabilityModelPricing = Loadable(
	() =>
		import('container/LLMObservability/Settings/ModelPricing/LLMObservabilityModelPricing'),
);

export const LLMObservabilityAttributeMapping = Loadable(
	() =>
		import('container/LLMObservability/AttributeMapping/LLMObservabilityAttributeMapping'),
);
