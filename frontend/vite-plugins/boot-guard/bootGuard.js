// Inlined into index.html by vite-plugins/inlineBootGuardPlugin.ts, not bundled or
// transpiled. Keep to ES2015, so a browser too old for the app can still show
// the message.
(function () {
	const MESSAGES = {
		unsupported: {
			title: 'Your browser is not supported',
			text:
				'SigNoz needs a newer browser. Update Chrome, Edge, Firefox or Safari, then reload this page.',
		},
		load: {
			title: 'SigNoz failed to load',
			text:
				'Part of the app could not be downloaded. Check your connection and reload the page. If it keeps happening, contact your administrator.',
		},
	};

	function createElement(tag, text) {
		const element = document.createElement(tag);
		element.textContent = text;
		return element;
	}

	function render(kind) {
		if (document.getElementById('signoz-boot-error')) {
			return;
		}
		const message = MESSAGES[kind];
		const box = document.createElement('div');
		box.id = 'signoz-boot-error';
		box.setAttribute('role', 'alert');
		box.setAttribute('data-testid', 'boot-error');
		box.appendChild(createElement('h1', message.title));
		box.appendChild(createElement('p', message.text));
		if (kind === 'load') {
			const reload = createElement('button', 'Reload');
			reload.type = 'button';
			reload.setAttribute('data-testid', 'boot-error-reload');
			reload.onclick = function () {
				window.location.reload();
			};
			box.appendChild(reload);
		}
		document.body.appendChild(box);
	}

	function renderWhenReady(kind) {
		if (document.body) {
			render(kind);
		} else {
			document.addEventListener('DOMContentLoaded', function () {
				render(kind);
			});
		}
	}

	const supportsImportMap = !!(
		window.HTMLScriptElement &&
		HTMLScriptElement.supports &&
		HTMLScriptElement.supports('importmap')
	);

	if (!supportsImportMap) {
		renderWhenReady('unsupported');
	}

	// A module script fires `error` when any file of its static import graph
	// fails to download. Without import maps, every chunk key is a 404.
	window.addEventListener(
		'error',
		function (event) {
			const target = event.target;
			if (target && target.tagName === 'SCRIPT' && target.type === 'module') {
				renderWhenReady(supportsImportMap ? 'load' : 'unsupported');
			}
		},
		true,
	);
})();
