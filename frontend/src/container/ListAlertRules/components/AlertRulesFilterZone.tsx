import FilterZone from 'components/ListFilter/FilterZone/FilterZone';
import type { SuggestionSource } from 'components/ListFilter/dsl/types';
import type { CreatorOptionsReturnType } from 'components/ListFilter/types';

import { RULES_DSL_GRAMMAR } from '../list.config';
import RuleStatesFilter from './RuleStatesFilter';

interface Props {
	query: string;
	states: string[];
	creator: CreatorOptionsReturnType;
	source: SuggestionSource;
	onQueryChange: (query: string) => void;
	onStatesChange: (states: string[]) => void;
}

function AlertRulesFilterZone({
	query,
	states,
	creator,
	source,
	onQueryChange,
	onStatesChange,
}: Props): JSX.Element {
	return (
		<FilterZone
			query={query}
			grammar={RULES_DSL_GRAMMAR}
			testIdPrefix="alert-rules"
			placeholder="DSL Filter — e.g. name CONTAINS 'cpu' AND labels.team = 'infra'"
			creatorOptions={creator.options}
			creatorSearchValue={creator.searchValue}
			onCreatorSearch={creator.onSearch}
			isCreatorLoading={creator.isLoading}
			source={source}
			onQueryChange={onQueryChange}
			extraFilters={<RuleStatesFilter states={states} onChange={onStatesChange} />}
			hasExtraFilters={states.length > 0}
			onClearAll={(): void => onStatesChange([])}
		/>
	);
}

export default AlertRulesFilterZone;
