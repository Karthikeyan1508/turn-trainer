import { MapplsError, codeForStatus } from './errors.js';
import { DEFAULT_ORIGIN } from './origin.js';
/** A character at or below a space, or the delete character: an address's parser removes or trims some of them, so a path holding one is not the path that is asked. */
export const NOT_PLAIN = /[\x00-\x20\x7f]/;
/** The service's sign on every answer it gives. */
const SIGN_HEADER = 'X-Request-Id';
/** The refusals this client built from the service's own error envelope (and from nothing else). */
const ownRefusals = new WeakSet();
/**
 * True for an error this client threw for a refusal the service itself made: the service's error envelope (`error.code`
 * and `requestId`) was in the answer. False for a refusal known by its status alone, and for anything that is not an
 * error a client of this package threw. Use it where code must tell "the service said no" from "it could not be asked".
 */
export function isOwnRefusal(e) { return typeof e === 'object' && e !== null && ownRefusals.has(e); }
/** An answer that does not settle a settling call: it fails, and may be tried again. */
export const notDone = (status) => new MapplsError('network', 'The answer did not come from Mappls World. Try again.', { details: { status } });
/** The service's own error envelope: `error.code` AND `requestId`, both strings. */
export function isOwnEnvelope(json) {
    const j = json;
    return !!j && typeof j === 'object' && typeof j.error?.code === 'string' && typeof j.requestId === 'string' && j.requestId !== '';
}
/**
 * True where the path's own part (before any `?` or `#`) holds an empty piece, `.` or `..` (`%2e` read as `.`, any case; a
 * backslash is a slash), or a character at or below a space or the delete character (no route has one, and an address's
 * parser would remove a tab or a line break and trim a space at the end: the path asked would not be the path written).
 */
export function badPath(path) {
    const own = path.split(/[?#]/, 1)[0];
    if (NOT_PLAIN.test(own))
        return true;
    const pieces = own.split(/[/\\]/);
    if (pieces[0] === '')
        pieces.shift(); // (the slash that starts the path)
    return pieces.some(p => { const d = p.replace(/%2e/gi, '.'); return d === '' || d === '.' || d === '..'; });
}
/** The client's transport: the API key, the language, the time limits, and the API's answers and errors. */
export class Http {
    constructor(opts) {
        /** Languages this server has refused; requests stop sending them (the server then answers in English). */
        this.refusedLangs = new Set();
        if (!opts || !opts.apiKey)
            throw new MapplsError('bad_request', 'MapplsClient: apiKey is required');
        this.apiKey = opts.apiKey;
        this.origin = (opts.baseUrl ?? DEFAULT_ORIGIN).replace(/\/+$/, '').replace(/\/v1$/, '');
        this.base = this.origin + '/v1';
        this.lang = opts.lang;
        this.deviceId = opts.deviceId;
        const f = opts.fetch ?? (typeof fetch !== 'undefined' ? fetch : undefined);
        if (!f)
            throw new MapplsError('bad_request', 'MapplsClient: no fetch available — pass options.fetch');
        this.fetchImpl = opts.fetch ? opts.fetch : f.bind(globalThis);
        this.timeoutMs = opts.timeoutMs ?? 20000;
    }
    /** Absolute URL for a path under `/v1`, with query (and optionally the key) appended. */
    url(path, query, withKey = false) {
        const parts = [];
        const q = withKey ? { ...query, key: this.apiKey } : query ?? {};
        for (const k of Object.keys(q)) {
            const v = q[k];
            if (v === undefined || v === null || v === '')
                continue;
            const s = Array.isArray(v) ? v.join(',') : String(v);
            parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(s).replace(/%2C/gi, ',').replace(/%3B/gi, ';'));
        }
        return this.base + path + (parts.length ? '?' + parts.join('&') : '');
    }
    get(path, query, opts = {}) { return this.request('GET', path, { ...opts, query }); }
    post(path, body, opts = {}) { return this.request('POST', path, { ...opts, body }); }
    put(path, body, opts = {}) { return this.request('PUT', path, { ...opts, body }); }
    patch(path, body, opts = {}) { return this.request('PATCH', path, { ...opts, body }); }
    delete(path, opts = {}) { return this.request('DELETE', path, opts); }
    /**
     * Sends a request. A path whose own part (before any `?` or `#`) holds an empty piece, `.` or `..` is refused
     * (`bad_request`) and nothing is asked.
     */
    async request(method, path, opts = {}) {
        if (badPath(path))
            throw new MapplsError('bad_request', 'This path is not valid.');
        try {
            return await this.once(method, path, opts);
        }
        catch (e) {
            if (this.langRefused(e))
                return this.request(method, path, opts);
            throw e;
        }
    }
    /** An older server validates `lang` strictly: true (and the language remembered) where it refused this one, so that the call is asked again without it. */
    langRefused(e) {
        if (!MapplsError.is(e, 'bad_request') || !this.lang || this.refusedLangs.has(this.lang) || !isLangRefusal(e))
            return false;
        this.refusedLangs.add(this.lang);
        return true;
    }
    /** The headers a call starts with: its own, and `Accept`. */
    head(_method, _path, opts) {
        return { Accept: 'application/json', ...opts.headers };
    }
    /** Before a keyed call leaves: what it waits for, where it waits (nothing here). */
    ready(_opts, _headers) { return undefined; }
    /** The call's last look before it is handed to fetch, with nothing awaited after it (nothing here). */
    leaving(_opts, _headers) { }
    /** How the call is sent: no cookies. */
    sendAs(_path) { return { credentials: 'omit' }; }
    /** A call that settles something for good (every DELETE): done only when the service itself says so. */
    settles(method, _opts) { return method === 'DELETE'; }
    /** The answer's status, read before its body (nothing here). */
    answered(_opts, _res) { }
    /** A good answer arrived (nothing here). */
    accepted(_method, _path) { }
    /** Paths where language has no meaning. */
    langless(path) { return NO_LANG_PATHS.test(path); }
    async once(method, path, opts) {
        const headers = this.head(method, path, opts);
        if (!opts.noKey)
            headers['X-Mappls-Key'] = this.apiKey;
        const wait = this.ready(opts, headers);
        if (wait)
            await wait;
        if (this.deviceId)
            headers['X-Mappls-Device'] = this.deviceId;
        this.leaving(opts, headers);
        const lang = this.lang && !this.refusedLangs.has(this.lang) ? this.lang : undefined;
        if (this.lang)
            headers['Accept-Language'] = this.lang === 'en' ? 'en' : `${this.lang}, en;q=0.5`;
        let body;
        if (opts.raw !== undefined) {
            body = opts.raw; // the runtime sets multipart boundaries; binary parts pass their own Content-Type
        }
        else if (opts.body !== undefined && method !== 'GET') {
            headers['Content-Type'] = 'application/json';
            const b = opts.body;
            const withLang = lang && LANG_BODY_PATHS.test(path) && b && typeof b === 'object' && !Array.isArray(b) && b['lang'] === undefined;
            body = JSON.stringify(withLang ? { ...b, lang } : (b && typeof b === 'object' && !Array.isArray(b) && b['lang'] !== undefined && this.refusedLangs.has(String(b['lang'])) ? { ...b, lang: undefined } : opts.body));
        }
        let query = opts.query;
        if (method === 'GET' && !this.langless(path)) {
            const explicit = query?.['lang'];
            if (explicit === undefined || explicit === null || explicit === '') {
                if (lang)
                    query = { ...query, lang };
            }
            else if (this.refusedLangs.has(String(explicit)))
                query = { ...query, lang: undefined };
        }
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
        let timedOut = false;
        const base = opts.timeoutMs ?? this.timeoutMs;
        const timeoutMs = base > 0 && opts.minTimeoutMs ? Math.max(base, opts.minTimeoutMs) : base;
        const timer = ctrl && timeoutMs > 0 ? setTimeout(() => { timedOut = true; ctrl.abort(); }, timeoutMs) : undefined;
        const onAbort = () => ctrl?.abort();
        if (opts.signal) {
            if (opts.signal.aborted)
                ctrl?.abort();
            else
                opts.signal.addEventListener('abort', onAbort, { once: true });
        }
        let res;
        try {
            res = await this.fetchImpl(this.url(path, query), { method, headers, body, ...this.sendAs(path), signal: ctrl?.signal });
        }
        catch (err) {
            if (timedOut)
                throw new MapplsError('timeout', 'Mappls World took too long to answer. Try again.', { cause: err });
            if (opts.signal?.aborted)
                throw new MapplsError('aborted', 'The request was cancelled.', { cause: err });
            throw new MapplsError('network', 'Mappls World cannot be reached. Check your connection.', { cause: err });
        }
        finally {
            if (timer)
                clearTimeout(timer);
            opts.signal?.removeEventListener('abort', onAbort);
        }
        const requestId = res.headers.get(SIGN_HEADER) ?? undefined;
        const limit = res.headers.get('X-RateLimit-Limit');
        if (limit !== null) {
            this.lastRateLimit = {
                limit: Number(limit),
                remaining: Number(res.headers.get('X-RateLimit-Remaining') ?? 0),
                reset: Number(res.headers.get('X-RateLimit-Reset') ?? 0),
            };
        }
        // An answer the platform marks as superseded (`X-Mappls-Status: superseded` — a suggestion for a keystroke the person
        // has already replaced: 200 with an empty list, and it arrives at once, before the answers to earlier and later
        // keystrokes) is NOT an answer: it is dropped here, as a request the caller cancelled is — so that no caller can
        // draw its empty list as "nothing found".
        if (res.headers.get('X-Mappls-Status') === 'superseded')
            throw new MapplsError('aborted', 'A later request took this one\'s place.', { requestId, details: { reason: 'superseded' } });
        // A call that settles something for good (every DELETE, and any other `settles` names) is done only when the service
        // itself says so; otherwise the call fails and may be tried again.
        const settles = this.settles(method, opts);
        if (settles && res.ok && !requestId)
            throw notDone(res.status);
        this.answered(opts, res);
        if (res.status === 204 || res.status === 205)
            return undefined;
        const text = await res.text();
        let json = undefined;
        if (text) {
            try {
                json = JSON.parse(text);
            }
            catch { /* handled below */ }
        }
        if (settles && (res.ok ? text !== '' && json === undefined : !isOwnEnvelope(json)))
            throw notDone(res.status);
        if (!res.ok) {
            const env = json;
            const code = env?.error?.code ?? codeForStatus(res.status);
            // (an answer that is not the API's own — a proxy or the network in between — still says what happened)
            const message = env?.error?.message ?? (res.status >= 502 && res.status <= 504 ? `The Mappls World API is not reachable just now (${res.status}). Try again in a moment.`
                : res.status >= 500 ? `The Mappls World API could not answer (${res.status}). Try again in a moment.`
                    : res.status === 401 || res.status === 403 ? `The Mappls World API refused the request (${res.status}).` : `Request failed (${res.status})`);
            const retry = res.headers.get('Retry-After');
            const refusal = new MapplsError(code, message, {
                status: res.status, requestId: env?.requestId ?? requestId, details: env?.error?.details,
                retryAfterS: retry ? Number(retry) : undefined,
            });
            if (isOwnEnvelope(json))
                ownRefusals.add(refusal);
            throw refusal;
        }
        this.accepted(method, path);
        if (text && json === undefined) {
            const ct = res.headers.get('Content-Type') ?? '';
            if (!ct.includes('json'))
                return text;
            throw new MapplsError('invalid_response', 'The server sent a response that could not be read.', { status: res.status, requestId });
        }
        return json;
    }
}
/** POST bodies that take `lang`. */
const LANG_BODY_PATHS = /^\/(routes|ask|search\/along-route|transit\/plan|transit\/fares\/quote|isochrone)(\/|$)/;
/** Paths where language has no meaning. */
const NO_LANG_PATHS = /^\/(health|openapi\.json|ingest|tiles|fonts|sprites)(\/|$)/;
function isLangRefusal(e) {
    const issues = e.details?.issues;
    if (Array.isArray(issues) && issues.some(i => i && (i.path === 'lang' || (Array.isArray(i.path) && i.path[0] === 'lang'))))
        return true;
    return /\blang\b/.test(e.message) && /invalid/i.test(e.message);
}
