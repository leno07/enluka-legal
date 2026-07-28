/**
 * Minimal Result type for the AI module. Kept local so the governed AI pipeline
 * has explicit success/failure flow without throwing across boundaries.
 */
export type Success<T> = Readonly<{ ok: true; value: T }>;
export type Failure<E> = Readonly<{ ok: false; error: E }>;
export type Result<T, E> = Success<T> | Failure<E>;

export const success = <T>(value: T): Success<T> => ({ ok: true, value });
export const failure = <E>(error: E): Failure<E> => ({ ok: false, error });
