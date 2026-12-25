import TagsInput from 'components/TagsInput/TagsInput';

interface KeyValueListProps {
	value: Record<string, string[]>;
	onChange: (value: Record<string, string[]>) => void;
}

function KeyValueList({ value, onChange }: KeyValueListProps): JSX.Element {
	return (
		<>
			{Object.entries(value).map(([key, keyValues]) => (
				<TagsInput
					key={key}
					label={key}
					placeholder="Values"
					searchPlaceholder="Type a value and press Enter"
					value={keyValues ?? []}
					onChange={(newValues): void => onChange({ ...value, [key]: newValues })}
				/>
			))}
		</>
	);
}

export default KeyValueList;
