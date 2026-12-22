/** Decode an encoded polyline (default precision 6 — `polyline6`) into points. */
export function decodePolyline(encoded, precision = 6) {
    const factor = Math.pow(10, precision);
    const out = [];
    let index = 0, lat = 0, lng = 0;
    const len = encoded.length;
    while (index < len) {
        let result = 0, shift = 0, b;
        do {
            b = encoded.charCodeAt(index++) - 63;
            result |= (b & 0x1f) << shift;
            shift += 5;
        } while (b >= 0x20 && index < len + 1);
        lat += result & 1 ? ~(result >> 1) : result >> 1;
        result = 0;
        shift = 0;
        do {
            b = encoded.charCodeAt(index++) - 63;
            result |= (b & 0x1f) << shift;
            shift += 5;
        } while (b >= 0x20 && index < len + 1);
        lng += result & 1 ? ~(result >> 1) : result >> 1;
        out.push({ lat: lat / factor, lng: lng / factor });
    }
    return out;
}
function encodeValue(v) {
    let s = '';
    let n = v < 0 ? ~(v << 1) : v << 1;
    while (n >= 0x20) {
        s += String.fromCharCode((0x20 | (n & 0x1f)) + 63);
        n >>>= 5;
    }
    return s + String.fromCharCode(n + 63);
}
/** Encode points as a polyline (default precision 6 — `polyline6`). */
export function encodePolyline(points, precision = 6) {
    const factor = Math.pow(10, precision);
    let out = '', pLat = 0, pLng = 0;
    for (const p of points) {
        const lat = Math.round(p.lat * factor), lng = Math.round(p.lng * factor);
        out += encodeValue(lat - pLat) + encodeValue(lng - pLng);
        pLat = lat;
        pLng = lng;
    }
    return out;
}
/** Decode to GeoJSON `[lng, lat]` positions. */
export function decodePolylineToLngLat(encoded, precision = 6) {
    return decodePolyline(encoded, precision).map(p => [p.lng, p.lat]);
}
