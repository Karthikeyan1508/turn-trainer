// The package's entry: the client (`MapplsClient`, `createClient`), its errors, its types and its helpers.
export { MapplsClient, createClient, ROUTING_TIMEOUT_MS } from './api-client.js';
export { MapplsError } from './errors.js';
export { isOwnRefusal } from './api-http.js';
export { decodePolyline, encodePolyline, decodePolylineToLngLat } from './polyline.js';
export { encodeDigipin, decodeDigipin, normalizeDigipin, isDigipin, isInDigipinBounds, isMapplsPin, DIGIPIN_BOUNDS, } from './digipin.js';
export { distanceM, bearingDeg, pathLengthM, bboxOf, formatLatLng, parseLatLng, formatBBox } from './geo.js';
export { pathPiece } from './path.js';
export { isCameraPose } from './types-immersive.js';
export { hasData, isMid, midClassLabel } from './types-provisioned.js';
export const VERSION = '2.1.0';
