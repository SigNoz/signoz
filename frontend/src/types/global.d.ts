// Fallback for tools that don't load the tsconfig content mappers (editors on
// TypeScript 6, Storybook docgen). TypeScript 7 types each module from its file.

// For CSS
declare module '*.module.css' {
	const classes: { [key: string]: string };
	export default classes;
}

// For SCSS
declare module '*.module.scss' {
	const classes: { [key: string]: string };
	export default classes;
}

declare interface WindowEventMap {
	AFTER_LOGIN: CustomEvent;
	LOGOUT: CustomEvent;
}

declare interface Window {
	Pylon: (command: string, ...args: unknown[]) => void;
}
