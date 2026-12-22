/**
 * DIGIPIN — India's open national addressing grid (Department of Posts).
 * A 10-character code (shown as `XXX-XXX-XXXX`) naming a ~4 m × 4 m cell.
 */
const GRID = [
    ['F', 'C', '9', '8'],
    ['J', '3', '2', '7'],
    ['K', '4', '5', '6'],
    ['L', 'M', 'P', 'T'],
];
export const DIGIPIN_BOUNDS = { minLat: 2.5, maxLat: 38.5, minLng: 63.5, maxLng: 99.5 };
const CHARS = 'FC98J327K456LMPT';
/** True when the point is inside the DIGIPIN grid (India and surrounding waters). */
export function isInDigipinBounds(p) {
    return p.lat >= DIGIPIN_BOUNDS.minLat && p.lat <= DIGIPIN_BOUNDS.maxLat && p.lng >= DIGIPIN_BOUNDS.minLng && p.lng <= DIGIPIN_BOUNDS.maxLng;
}
/** Encode a location as a DIGIPIN (`"39J-438-TJC7"`). Throws RangeError outside the grid. */
export function encodeDigipin(p) {
    if (!isInDigipinBounds(p))
        throw new RangeError('Location is outside the DIGIPIN grid');
    let minLat = DIGIPIN_BOUNDS.minLat, maxLat = DIGIPIN_BOUNDS.maxLat;
    let minLng = DIGIPIN_BOUNDS.minLng, maxLng = DIGIPIN_BOUNDS.maxLng;
    let out = '';
    for (let level = 1; level <= 10; level++) {
        const latDiv = (maxLat - minLat) / 4, lngDiv = (maxLng - minLng) / 4;
        let row = 3 - Math.floor((p.lat - minLat) / latDiv);
        let col = Math.floor((p.lng - minLng) / lngDiv);
        row = Math.max(0, Math.min(3, row));
        col = Math.max(0, Math.min(3, col));
        out += GRID[row][col];
        if (level === 3 || level === 6)
            out += '-';
        maxLat = minLat + latDiv * (4 - row);
        minLat = minLat + latDiv * (3 - row);
        minLng = minLng + lngDiv * col;
        maxLng = minLng + lngDiv;
    }
    return out;
}
/** Strip separators/upper-case; returns null if it is not a DIGIPIN. */
export function normalizeDigipin(code) {
    const c = code.replace(/[\s-]/g, '').toUpperCase();
    if (c.length !== 10)
        return null;
    for (const ch of c)
        if (!CHARS.includes(ch))
            return null;
    return `${c.slice(0, 3)}-${c.slice(3, 6)}-${c.slice(6)}`;
}
export function isDigipin(code) { return normalizeDigipin(code) !== null; }
/** Decode a DIGIPIN to its cell centre and bounds. Throws on malformed input. */
export function decodeDigipin(code) {
    const norm = normalizeDigipin(code);
    if (!norm)
        throw new RangeError('Not a DIGIPIN');
    const c = norm.replace(/-/g, '');
    let minLat = DIGIPIN_BOUNDS.minLat, maxLat = DIGIPIN_BOUNDS.maxLat;
    let minLng = DIGIPIN_BOUNDS.minLng, maxLng = DIGIPIN_BOUNDS.maxLng;
    for (const ch of c) {
        let row = -1, col = -1;
        for (let r = 0; r < 4; r++) {
            const i = GRID[r].indexOf(ch);
            if (i >= 0) {
                row = r;
                col = i;
                break;
            }
        }
        const latDiv = (maxLat - minLat) / 4, lngDiv = (maxLng - minLng) / 4;
        const lat1 = maxLat - latDiv * (row + 1), lat2 = maxLat - latDiv * row;
        const lng1 = minLng + lngDiv * col, lng2 = minLng + lngDiv * (col + 1);
        minLat = lat1;
        maxLat = lat2;
        minLng = lng1;
        maxLng = lng2;
    }
    return { location: { lat: (minLat + maxLat) / 2, lng: (minLng + maxLng) / 2 }, bbox: [minLng, minLat, maxLng, maxLat] };
}
/** A Mappls Pin is 6 characters A–Z / 0–9 (e.g. `8IH2CQ`). */
export function isMapplsPin(code) { return /^[A-Z0-9]{6}$/.test(code.trim().toUpperCase()); }
