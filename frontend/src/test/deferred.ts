/**
 * A promise the test settles by hand, so it can assert on what a component
 * shows while a request is in flight, and again once the request has failed or
 * succeeded.
 */
export function deferred<T = void>() {
    let resolve!: (value: T) => void;
    let reject!: (reason?: unknown) => void;
    const promise = new Promise<T>((onResolve, onReject) => {
        resolve = onResolve;
        reject = onReject;
    });
    return { promise, resolve, reject };
}
