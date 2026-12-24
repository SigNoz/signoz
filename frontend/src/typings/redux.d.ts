// eslint-disable-next-line no-restricted-imports -- types the store that already exists
import type { Action, UnknownAction } from 'redux';
import type { ThunkAction } from 'redux-thunk';

/** The store runs redux-thunk, so every `Dispatch` also takes a thunk. */
declare module 'redux' {
	// `UnknownAction` has to stay the default: an augmentation must repeat the original type parameters.
	interface Dispatch<A extends Action = UnknownAction> {
		<R>(thunk: ThunkAction<R, any, unknown, any>): R;
	}
}
