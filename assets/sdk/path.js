/** One piece of a request's path, made from a caller's word: every call of the package builds its paths with it. */
import { MapplsError } from './errors.js';
/** `.` and `..`, once `%2e` is read as `.` (in any case). */
const STEPS = new Set(['.', '..']);
/** Where a word's own parts meet: a slash or a backslash, also percent-written. */
const PARTS = /\/|\\|%2f|%5c/i;
const refused = (cause) => new MapplsError('bad_request', 'This id is not valid.', cause === undefined ? {} : { cause });
/**
 * Makes a word one piece of a request's path; an empty word, `.` or `..`, or a word with `.` or `..` between its
 * slashes, is refused (`MapplsError` `bad_request`).
 */
export function pathPiece(word) {
    // (at run time anything else - undefined, null, an object, a number that is not finite - is refused the same way)
    const w = word;
    const s = typeof w === 'string' ? w : typeof w === 'number' && Number.isFinite(w) ? String(w) : undefined;
    if (s === undefined || s === '' || s.replace(/%2e/gi, '.').split(PARTS).some(p => STEPS.has(p)))
        throw refused();
    try {
        return encodeURIComponent(s);
    }
    catch (e) {
        throw refused(e);
    } // a lone surrogate cannot be encoded
}
