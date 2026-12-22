/** Error thrown by every `@mapplsworld/sdk` call that does not succeed. */
export class MapplsError extends Error {
    constructor(code, message, init = {}) {
        super(message);
        this.name = 'MapplsError';
        this.code = code;
        this.status = init.status ?? 0;
        this.requestId = init.requestId;
        this.details = init.details;
        this.retryAfterS = init.retryAfterS;
        if (init.cause !== undefined)
            this.cause = init.cause;
        Object.setPrototypeOf(this, MapplsError.prototype);
    }
    /** True when the failure is connectivity rather than an API answer. */
    get isOffline() { return this.code === 'network' || this.code === 'timeout'; }
    static is(e, code) {
        return e instanceof MapplsError && (code === undefined || e.code === code);
    }
}
const STATUS_CODES = {
    400: 'bad_request', 401: 'unauthorized', 403: 'forbidden', 404: 'not_found', 409: 'conflict',
    422: 'bad_request', 429: 'rate_limited', 503: 'unavailable',
};
export function codeForStatus(status) {
    return STATUS_CODES[status] ?? (status >= 500 ? 'internal' : 'bad_request');
}
