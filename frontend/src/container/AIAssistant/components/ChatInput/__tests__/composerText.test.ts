import { MAX_MESSAGE_LENGTH } from '../../../constants';
import { isTooLong, nextText } from '../composerText';

const full = 'a'.repeat(MAX_MESSAGE_LENGTH);
const tooLong = `${full}bcd`;

it('cuts pasted text at the limit', () => {
	expect(nextText(tooLong, '')).toBe(full);
});

it('lets text over the limit shrink but not grow, so its end is never cut', () => {
	expect(nextText(`${full}bc`, tooLong)).toBe(`${full}bc`);
	expect(nextText(`x${tooLong}`, tooLong)).toBe(tooLong);
});

it('counts only the text that is sent', () => {
	expect(isTooLong(`${full}  `)).toBe(false);
	expect(isTooLong(tooLong)).toBe(true);
});
