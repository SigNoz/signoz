import type { JSX as ReactJSX } from 'react';

/**
 * `@types/react` 19 dropped the global `JSX` namespace in favour of `React.JSX`.
 * This keeps the bare `JSX.Element` the codebase annotates components with.
 */
declare global {
	namespace JSX {
		type ElementType = ReactJSX.ElementType;
		type Element = ReactJSX.Element;
		type ElementClass = ReactJSX.ElementClass;
		type ElementAttributesProperty = ReactJSX.ElementAttributesProperty;
		type ElementChildrenAttribute = ReactJSX.ElementChildrenAttribute;
		type LibraryManagedAttributes<C, P> = ReactJSX.LibraryManagedAttributes<C, P>;
		type IntrinsicAttributes = ReactJSX.IntrinsicAttributes;
		type IntrinsicClassAttributes<T> = ReactJSX.IntrinsicClassAttributes<T>;
		type IntrinsicElements = ReactJSX.IntrinsicElements;
	}
}
