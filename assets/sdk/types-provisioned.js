/** True when a provisioned result carries data you may show (`live`, `scheduled`, `estimated` or `stale`). */
export function hasData(p) {
    return !!p && p.status !== undefined && p.status !== 'unavailable' && p.status !== 'empty';
}
const MID_RE = /^M[A-Z][0-9A-HJKMNP-TV-Z]{12}$/;
/** True when the string has the Mappls ID shape (`M` + class letter + 12 Crockford base32 chars). */
export function isMid(s) { return MID_RE.test(s); }
const MID_CLASSES = {
    P: 'place', A: 'address', S: 'street', R: 'road segment', B: 'building', V: 'venue', E: 'report', T: 'transit stop',
    N: 'transit line', G: 'area', W: 'water', L: 'land', I: 'imagery', X: 'feature',
};
/** Human label for the class letter of a Mappls ID, e.g. `"building"`. */
export function midClassLabel(midOrClass) {
    const c = midOrClass.length === 1 ? midOrClass : midOrClass.charAt(1);
    return MID_CLASSES[c] ?? 'feature';
}
