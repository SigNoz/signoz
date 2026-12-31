import { useCallback, useMemo, useState } from 'react';
import { toast } from '@signozhq/ui/toast';
import { Button } from '@signozhq/ui/button';
import { Input } from '@signozhq/ui/input';
import useDebouncedFn from 'hooks/useDebouncedFunction';
import { Check, TableColumnsSplit, X } from '@signozhq/icons';
import { FloatingPanel } from 'periscope/components/FloatingPanel';
import { buildCompositeKey } from 'container/OptionsMenu/utils';
import { FieldKeysConfigProp } from 'api/querySuggestions/types';
import { BuilderQueryType, TelemetryFieldKey } from 'types/api/v5/queryRange';
import { DataSource } from 'types/common/queryBuilder';

import AddedFields from './AddedFields';
import OtherFields from './OtherFields';

import styles from './FieldsSelector.module.scss';

const DEFAULT_PANEL_WIDTH = 350;
const DEFAULT_PANEL_HEIGHT_OFFSET = 100;
const DEFAULT_PANEL_RIGHT_INSET = 100;
const DEFAULT_PANEL_TOP_INSET = 50;

interface FieldsSelectorProps {
	isOpen: boolean;
	title: string;
	fields: TelemetryFieldKey[];
	onFieldsChange: (fields: TelemetryFieldKey[]) => void;
	onClose: () => void;
	signal: DataSource;
	maxFields?: number;
	requiredFields?: readonly string[];
	// Lets users add a free-typed field which
	// does not show up in the suggestions
	allowCustomFields?: boolean;
	fieldKeysConfig?: FieldKeysConfigProp;
	builderQueryType?: BuilderQueryType;
	extraFields?: TelemetryFieldKey[];
	width?: number;
	height?: number;
	defaultPosition?: { x: number; y: number };
}

type FieldsSelectorContentProps = Omit<FieldsSelectorProps, 'isOpen'>;

// Inner component: holds all hooks + UI. Gets mounted/unmounted via the
// outer gate so opening always seeds a fresh draft from `fields`.
// Assumes `fields` arrives normalized (key populated) — see outer gate.
function FieldsSelectorContent({
	title,
	fields,
	onFieldsChange,
	onClose,
	signal,
	maxFields,
	requiredFields,
	allowCustomFields,
	fieldKeysConfig,
	builderQueryType,
	extraFields,
	width = DEFAULT_PANEL_WIDTH,
	height,
	defaultPosition,
}: FieldsSelectorContentProps): JSX.Element {
	const resolvedHeight =
		height ?? window.innerHeight - DEFAULT_PANEL_HEIGHT_OFFSET;
	const resolvedPosition = defaultPosition ?? {
		x: window.innerWidth - width - DEFAULT_PANEL_RIGHT_INSET,
		y: DEFAULT_PANEL_TOP_INSET,
	};

	const [draftFields, setDraftFields] = useState<TelemetryFieldKey[]>(fields);
	const [inputValue, setInputValue] = useState('');
	const [debouncedInputValue, setDebouncedInputValue] = useState('');

	const debouncedUpdate = useDebouncedFn((value) => {
		setDebouncedInputValue(value as string);
	}, 400);

	const handleInputChange = useCallback(
		(e: React.ChangeEvent<HTMLInputElement>): void => {
			const value = e.target.value.trim();
			setInputValue(value);
			debouncedUpdate(value);
		},
		[debouncedUpdate],
	);

	const handleAdd = useCallback(
		(field: TelemetryFieldKey): void => {
			setDraftFields((prev) => {
				if (maxFields !== undefined && prev.length >= maxFields) {
					return prev;
				}
				if (prev.some((f) => f.key === field.key)) {
					return prev;
				}
				return [...prev, field];
			});
		},
		[maxFields],
	);

	const handleSave = useCallback((): void => {
		onFieldsChange(draftFields);
		toast.success('Saved successfully', {
			position: 'top-right',
		});
		onClose();
	}, [draftFields, onFieldsChange, onClose]);

	const handleDiscard = useCallback((): void => {
		setDraftFields(fields);
	}, [fields]);

	const hasUnsavedChanges = useMemo(
		() =>
			!(
				draftFields.length === fields.length &&
				draftFields.every((f, i) => f.key === fields[i]?.key)
			),
		[draftFields, fields],
	);

	const isAtLimit = maxFields !== undefined && draftFields.length >= maxFields;

	return (
		<FloatingPanel
			isOpen
			width={width}
			height={resolvedHeight}
			defaultPosition={resolvedPosition}
			enableResizing={false}
		>
			<div className={styles.root}>
				<div className={styles.header}>
					<div className={styles.title}>
						<TableColumnsSplit size={16} />
						{title}
					</div>
					<X className={styles.closeIcon} size={16} onClick={onClose} />
				</div>

				<section className={styles.searchInput}>
					<Input
						type="text"
						size="lg"
						value={inputValue}
						placeholder="Search for a field..."
						onChange={handleInputChange}
						testId="fields-selector-search"
					/>
				</section>

				<AddedFields
					inputValue={inputValue}
					fields={draftFields}
					onFieldsChange={setDraftFields}
					maxFields={maxFields}
					requiredFields={requiredFields}
				/>

				<OtherFields
					signal={signal}
					debouncedInputValue={debouncedInputValue}
					addedFields={draftFields}
					onAdd={handleAdd}
					isAtLimit={isAtLimit}
					allowCustomFields={allowCustomFields}
					fieldKeysConfig={fieldKeysConfig}
					builderQueryType={builderQueryType}
					extraFields={extraFields}
				/>

				{hasUnsavedChanges && (
					<div className={styles.footer}>
						<Button
							size="md"
							variant="outlined"
							color="secondary"
							onClick={handleDiscard}
							prefix={<X width={14} height={14} />}
						>
							Discard
						</Button>
						<Button
							size="md"
							variant="solid"
							color="primary"
							onClick={handleSave}
							prefix={<Check width={14} height={14} />}
							testId="fields-selector-save"
						>
							Save changes
						</Button>
					</div>
				)}
			</div>
		</FloatingPanel>
	);
}

// Outer gate: normalizes `fields` once (populates `key` so downstream code
// can read it directly) and decides whether the inner component renders.
// When isOpen flips false→true, the inner remounts → draft state seeds fresh.
function FieldsSelector({
	isOpen,
	fields,
	...rest
}: FieldsSelectorProps): JSX.Element | null {
	const normalizedFields = useMemo<TelemetryFieldKey[]>(
		() =>
			fields.map((f) => ({
				...f,
				key: buildCompositeKey(f.name, f.fieldContext, f.fieldDataType),
			})),
		[fields],
	);

	if (!isOpen) {
		return null;
	}
	return <FieldsSelectorContent {...rest} fields={normalizedFields} />;
}

export default FieldsSelector;
