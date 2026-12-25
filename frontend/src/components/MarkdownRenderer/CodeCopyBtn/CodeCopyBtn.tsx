import React, { useState } from 'react';
import { Check, Copy } from '@signozhq/icons';
import cx from 'classnames';

import './CodeCopyBtn.scss';

const DEFAULT_ON_COPY_CLICK = (): void => {};

function CodeCopyBtn({
	children,
	onCopyClick = DEFAULT_ON_COPY_CLICK,
}: {
	children: React.ReactNode;
	onCopyClick?: (additionalInfo?: Record<string, unknown>) => void;
}): JSX.Element {
	const [isSnippetCopied, setIsSnippetCopied] = useState(false);

	const handleClick = (): void => {
		let copiedText = '';
		if (children && Array.isArray(children)) {
			setIsSnippetCopied(true);
			// oxlint-disable-next-line signoz/no-navigator-clipboard
			navigator.clipboard.writeText(children[0].props.children[0]).finally(() => {
				copiedText = (children[0].props.children[0] as string).slice(0, 200); // slicing is done due to the limitation in accepted char length in attributes
				setTimeout(() => {
					setIsSnippetCopied(false);
				}, 1000);
			});
			copiedText = (children[0].props.children[0] as string).slice(0, 200);
		}

		onCopyClick?.({ copiedText });
	};

	return (
		<div className={cx('code-copy-btn', isSnippetCopied ? 'copied' : '')}>
			<button type="button" onClick={handleClick}>
				{!isSnippetCopied ? <Copy size="md" /> : <Check size="md" />}
			</button>
		</div>
	);
}

export default CodeCopyBtn;
