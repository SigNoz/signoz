import { render } from 'tests/test-utils';

import { BlockRegistry } from '../../BlockRegistry';
import RichCodeBlock from '../RichCodeBlock';

describe('RichCodeBlock', () => {
	it('hands a block the same data while the rest of the reply streams', () => {
		const received: unknown[] = [];
		BlockRegistry.register('probe', ({ data }) => {
			received.push(data);
			return <div />;
		});
		const block = (
			<RichCodeBlock className="language-ai-probe">{'{"a":1}'}</RichCodeBlock>
		);
		const { rerender } = render(block);

		rerender(
			<RichCodeBlock className="language-ai-probe">{'{"a":1}\n'}</RichCodeBlock>,
		);

		expect(received.length).toBeGreaterThan(1);
		expect(new Set(received).size).toBe(1);
	});
});
