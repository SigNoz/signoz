import React, { Dispatch, SetStateAction, useState } from 'react';
import { Check, Plus, X } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Input } from '@signozhq/ui/input';
import { Pill } from '@signozhq/ui/pill';

import './Badges.styles.scss';

function Badges({ tags, setTags }: AddTagsProps): JSX.Element {
	const [inputValue, setInputValue] = useState<string>('');
	const [inputVisible, setInputVisible] = useState<boolean>(false);

	const handleInputConfirm = (): void => {
		if (tags.indexOf(inputValue) > -1) {
			return;
		}

		if (inputValue) {
			setTags([...tags, inputValue]);
		}
		setInputVisible(false);
		setInputValue('');
	};

	const handleClose = (removedTag: string): void => {
		const newTags = tags.filter((tag) => tag !== removedTag);
		setTags(newTags);
	};

	const showInput = (): void => {
		setInputVisible(true);
		setInputValue('');
	};

	const hideInput = (): void => {
		setInputValue('');
		setInputVisible(false);
	};

	return (
		<div className="tags-container">
			{tags.map<React.ReactNode>((tag) => (
				<Pill.Closeable
					textTransform="none"
					key={tag}
					onClose={() => handleClose(tag)}
				>
					{tag}
				</Pill.Closeable>
			))}

			{inputVisible && (
				<div className="add-tag-container">
					<Input
						type="text"
						// oxlint-disable-next-line jsx_a11y/no-autofocus
						autoFocus
						value={inputValue}
						onChange={(event): void => setInputValue(event.target.value)}
						onKeyDown={(event): void => {
							if (event.key === 'Enter') {
								handleInputConfirm();
							}
						}}
					/>

					<div className="confirm-cancel-actions">
						<Button
							variant="solid"
							color="primary"
							size="sm"
							icon
							aria-label="Add tag"
							onClick={handleInputConfirm}
						>
							<Check size={14} />
						</Button>

						<Button
							variant="solid"
							color="primary"
							size="sm"
							icon
							aria-label="Cancel tag"
							onClick={hideInput}
						>
							<X size={14} />
						</Button>
					</div>
				</div>
			)}

			{!inputVisible && (
				<Button
					variant="solid"
					color="primary"
					size="sm"
					prefix={<Plus size="md" />}
					onClick={showInput}
				>
					New Tag
				</Button>
			)}
		</div>
	);
}

interface AddTagsProps {
	tags: string[];
	setTags: Dispatch<SetStateAction<string[]>>;
}

export default Badges;
