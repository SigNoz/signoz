import {
	parseAsStringEnum,
	useQueryState,
	type UseQueryStateReturn,
} from 'nuqs';

import {
	MODEL_COSTS_TAB,
	type ModelPricingTab,
	TAB_KEY,
	UNPRICED_MODELS_TAB,
} from '../constants';

export function useModelPricingTab(): UseQueryStateReturn<
	ModelPricingTab,
	ModelPricingTab
> {
	return useQueryState(
		TAB_KEY,
		parseAsStringEnum<ModelPricingTab>([
			MODEL_COSTS_TAB,
			UNPRICED_MODELS_TAB,
		]).withDefault(MODEL_COSTS_TAB),
	);
}
