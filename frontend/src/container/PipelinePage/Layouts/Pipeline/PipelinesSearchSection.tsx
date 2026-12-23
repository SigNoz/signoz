import {
	ChangeEvent,
	Dispatch,
	SetStateAction,
	useEffect,
	useMemo,
	useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { X } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Input } from '@signozhq/ui/input';
import { debounce } from 'lodash-es';

function PipelinesSearchSection({
	setPipelineSearchValue,
}: PipelinesSearchSectionProps): JSX.Element {
	const { t } = useTranslation(['pipeline']);
	const [searchValue, setSearchValue] = useState('');

	const debouncedSearch = useMemo(
		() => debounce(setPipelineSearchValue, 300),
		[setPipelineSearchValue],
	);
	useEffect(() => (): void => debouncedSearch.cancel(), [debouncedSearch]);

	const handleSearch = (value: string): void => {
		setSearchValue(value);
		debouncedSearch(value);
	};

	return (
		<Input
			type="text"
			placeholder={t('search_pipeline_placeholder')}
			value={searchValue}
			onChange={(event: ChangeEvent<HTMLInputElement>): void =>
				handleSearch(event.target.value)
			}
			suffix={
				searchValue ? (
					<Button
						size="sm"
						variant="ghost"
						color="secondary"
						icon
						aria-label="Clear search"
						onClick={(): void => handleSearch('')}
					>
						<X />
					</Button>
				) : undefined
			}
		/>
	);
}

interface PipelinesSearchSectionProps {
	setPipelineSearchValue: Dispatch<SetStateAction<string>>;
}

export default PipelinesSearchSection;
