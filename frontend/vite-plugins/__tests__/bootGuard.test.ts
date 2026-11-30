import { readFileSync } from 'fs';
import { resolve } from 'path';
import { screen } from '@testing-library/react';

const guard = readFileSync(
	resolve(__dirname, '../../boot-guard/bootGuard.js'),
	'utf8',
);

function runGuard(supportsImportMap: boolean): void {
	document.head.innerHTML = '';
	document.body.innerHTML = '';
	Object.assign(HTMLScriptElement, {
		supports: (type: string) => supportsImportMap && type === 'importmap',
	});

	const script = document.createElement('script');
	script.textContent = guard;
	document.body.appendChild(script);
}

function addScript(type: string): HTMLScriptElement {
	const script = document.createElement('script');
	script.type = type;
	document.head.appendChild(script);
	return script;
}

describe('boot guard', () => {
	let removeListeners: () => void = () => {};

	beforeEach(() => {
		const added: Parameters<typeof window.addEventListener>[] = [];
		const addEventListener = window.addEventListener.bind(window);
		jest
			.spyOn(window, 'addEventListener')
			.mockImplementation((...args: Parameters<typeof addEventListener>) => {
				added.push(args);
				addEventListener(...args);
			});
		removeListeners = (): void => {
			added.forEach((args) => window.removeEventListener(...args));
		};
	});

	afterEach(() => {
		removeListeners();
		jest.restoreAllMocks();
	});

	it('shows nothing while the app loads', () => {
		runGuard(true);

		expect(screen.queryByTestId('boot-error')).not.toBeInTheDocument();
	});

	it('shows the load error when the entry module fails', () => {
		runGuard(true);

		addScript('module').dispatchEvent(new Event('error'));

		expect(screen.getByTestId('boot-error')).toHaveTextContent(
			'SigNoz failed to load',
		);
		expect(screen.getByTestId('boot-error-reload')).toBeInTheDocument();
	});

	it('ignores errors from classic scripts', () => {
		runGuard(true);

		addScript('text/javascript').dispatchEvent(new Event('error'));

		expect(screen.queryByTestId('boot-error')).not.toBeInTheDocument();
	});

	it('asks for a newer browser when import maps are not supported', () => {
		runGuard(false);

		expect(screen.getByTestId('boot-error')).toHaveTextContent(
			'Your browser is not supported',
		);
		expect(screen.queryByTestId('boot-error-reload')).not.toBeInTheDocument();
	});
});
