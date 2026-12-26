import { Input } from '@signozhq/ui/input';
import { Button } from '@signozhq/ui/button';
import { Check, TableColumnsSplit, X } from '@signozhq/icons';
import { QuickfiltertypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import { TelemetryFieldKey } from 'types/api/v5/queryRange';

import AddedFilters from './AddedFilters';
import useQuickFilterSettings from './hooks/useQuickFilterSettings';
import OtherFilters from './OtherFilters';

import './QuickFiltersSettings.styles.scss';

function QuickFiltersSettings({
	savedFiltersSource,
	setIsSettingsOpen,
	customFilters,
	refetchCustomFilters,
}: {
	savedFiltersSource: QuickfiltertypesSourceDTO;
	setIsSettingsOpen: (isSettingsOpen: boolean) => void;
	customFilters: TelemetryFieldKey[];
	refetchCustomFilters: () => void;
}): JSX.Element {
	const {
		handleSettingsClose,
		handleDiscardChanges,
		addedFilters,
		setAddedFilters,
		handleSaveChanges,
		hasUnsavedChanges,
		isUpdatingCustomFilters,
		inputValue,
		handleInputChange,
		debouncedInputValue,
	} = useQuickFilterSettings({
		setIsSettingsOpen,
		customFilters,
		refetchCustomFilters,
		savedFiltersSource,
	});

	return (
		<>
			<div className="qf-header">
				<div className="qf-title">
					<TableColumnsSplit size={16} />
					Edit quick filters
				</div>
				<Button
					variant="ghost"
					color="secondary"
					size="sm"
					icon
					aria-label="Close"
					onClick={handleSettingsClose}
					testId="quick-filters-settings-close"
				>
					<X size={14} />
				</Button>
			</div>
			<section className="search">
				<Input
					type="text"
					size="lg"
					value={inputValue}
					placeholder="Search for a filter..."
					onChange={handleInputChange}
				/>
			</section>
			<AddedFilters
				inputValue={inputValue}
				addedFilters={addedFilters}
				setAddedFilters={setAddedFilters}
			/>
			<OtherFilters
				savedFiltersSource={savedFiltersSource}
				inputValue={debouncedInputValue}
				addedFilters={addedFilters}
				setAddedFilters={setAddedFilters}
			/>
			{hasUnsavedChanges && (
				<div className="qf-footer">
					<Button
						variant="outlined"
						color="secondary"
						size="md"
						width="50%"
						onClick={handleDiscardChanges}
						testId="quick-filters-settings-discard"
						prefix={<X size={16} />}
					>
						Discard
					</Button>
					<Button
						variant="solid"
						color="primary"
						size="md"
						width="50%"
						onClick={handleSaveChanges}
						prefix={<Check size={16} />}
						loading={isUpdatingCustomFilters}
						testId="quick-filters-settings-save"
					>
						Save changes
					</Button>
				</div>
			)}
		</>
	);
}

export default QuickFiltersSettings;
