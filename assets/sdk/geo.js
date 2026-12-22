const R = 6371008.8;
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
/** Great-circle distance in metres. */
export function distanceM(a, b) {
    const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
    const s = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}
/** Initial bearing a → b in degrees, 0..360 clockwise from north. */
export function bearingDeg(a, b) {
    const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
    const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
    return (deg(Math.atan2(y, x)) + 360) % 360;
}
/** Length of a path in metres. */
export function pathLengthM(points) {
    let d = 0;
    for (let i = 1; i < points.length; i++)
        d += distanceM(points[i - 1], points[i]);
    return d;
}
export function bboxOf(points) {
    if (!points.length)
        return null;
    let minLng = Infinity, minLat = Infinity, maxLng = -Infinity, maxLat = -Infinity;
    for (const p of points) {
        if (p.lng < minLng)
            minLng = p.lng;
        if (p.lng > maxLng)
            maxLng = p.lng;
        if (p.lat < minLat)
            minLat = p.lat;
        if (p.lat > maxLat)
            maxLat = p.lat;
    }
    return [minLng, minLat, maxLng, maxLat];
}
/** `"28.5916,77.2273"` — the `lat,lng` query-string form used by the API. */
export function formatLatLng(p, digits = 6) {
    return `${p.lat.toFixed(digits)},${p.lng.toFixed(digits)}`;
}
/** Parse `"lat,lng"`; returns null when it is not a coordinate pair. */
export function parseLatLng(s) {
    const m = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(s);
    if (!m)
        return null;
    const lat = Number(m[1]), lng = Number(m[2]);
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180)
        return null;
    return { lat, lng };
}
export function formatBBox(b, digits = 6) {
    return b.map(n => n.toFixed(digits)).join(',');
}
