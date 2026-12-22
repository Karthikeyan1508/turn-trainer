import { Http } from './api-http.js';
import { formatBBox, formatLatLng } from './geo.js';
import { pathPiece } from './path.js';
export const near = (p) => (p === undefined ? undefined : typeof p === 'string' ? p : formatLatLng(p));
export const box = (b) => (b === undefined ? undefined : typeof b === 'string' ? b : formatBBox(b));
/**
 * How long the SDK waits for a routing call (directions, optimize, matrix, isochrone, snap): 5 s longer than
 * the 30 s after which the API gives up on one and answers 503 `unavailable` — so a slow route is the API's own error,
 * with its `Retry-After`, never a client-side `timeout`.
 */
export const ROUTING_TIMEOUT_MS = 35000;
export const long = (o) => ({ minTimeoutMs: ROUTING_TIMEOUT_MS, ...o });
export const walk = ({ walkEnds, ...o }) => ({ ...long(o), ...(walkEnds ? { query: { accepts: 'walk_ends' } } : {}) });
/**
 * Client of the Mappls World Platform API.
 *
 * An id is one piece of the path: an empty id, `.` or `..`, or an id with `.` or `..` between its slashes, is refused
 * (`bad_request`) and nothing is asked.
 *
 * ```ts
 * const mappls = new MapplsClient({ apiKey: 'mpk_…' });
 * const { items } = await mappls.search.text({ q: 'ev charging', near: { lat: 28.5916, lng: 77.2273 } });
 * ```
 */
export class MapplsClient {
    constructor(options) {
        // ───────────────────────── Platform ─────────────────────────
        this.platform = {
            health: (o = {}) => this.http.get('/health', undefined, { ...o, noKey: true }),
            /** One row per provisioned dataset: which data the platform has, and where. */
            coverage: (o = {}) => this.http.get('/coverage', undefined, o),
            /**
             * The map's settings for your key (`GET /v1/config`): where the map is and where to open it, its styles and languages,
             * the units and the driving side by country, the most a request may ask for, and which features have data
             * (`features`). Read it once when your app starts.
             */
            mapConfig: (o = {}) => this.http.get('/config', undefined, o),
            legalNotices: (o = {}) => this.http.get('/legal/notices', undefined, o),
            openapi: (o = {}) => this.http.get('/openapi.json', undefined, { ...o, noKey: true }),
        };
        // ───────────────────────── Maps ─────────────────────────
        this.maps = {
            styles: (o = {}) => this.http.get('/styles', undefined, o),
            /** URL of a Mappls style document with the key injected. */
            styleUrl: (id, params = {}) => this.http.url(`/styles/${pathPiece(id)}.json`, params, true),
            style: async (id, o = {}) => this.http.get(`/styles/${pathPiece(id)}.json`, { key: this.http.apiKey }, o),
            tilesetUrl: (tileset) => this.http.url(`/tiles/${pathPiece(tileset)}.json`, undefined, true),
            tileset: async (tileset, o = {}) => this.http.get(`/tiles/${pathPiece(tileset)}.json`, undefined, o),
            /** `{z}/{x}/{y}` template for a tileset. */
            tileUrlTemplate: (tileset, params = {}) => this.http.url(`/tiles/${pathPiece(tileset)}/{z}/{x}/{y}.mvt`, params, true).replace(/%7B/gi, '{').replace(/%7D/gi, '}'),
            /** `{z}/{x}/{y}` template for satellite imagery raster tiles (dataset `imagery.satellite`). */
            imageryTileUrlTemplate: () => this.http.url('/tiles/imagery/{z}/{x}/{y}', undefined, true).replace(/%7B/gi, '{').replace(/%7D/gi, '}'),
            /** `{z}/{x}/{y}` template for terrain-RGB DEM tiles (dataset `terrain.dem`). */
            terrainTileUrlTemplate: () => this.http.url('/tiles/terrain/{z}/{x}/{y}.png', undefined, true).replace(/%7B/gi, '{').replace(/%7D/gi, '}'),
            /** `{z}/{x}/{y}` template for land-cover class tiles (8-bit PNG, one class id per pixel). */
            landcoverTileUrlTemplate: () => this.http.url('/tiles/landcover/{z}/{x}/{y}.png', undefined, true).replace(/%7B/gi, '{').replace(/%7D/gi, '}'),
            /** `{z}/{x}/{y}` template for night-lights tiles. */
            lightsTileUrlTemplate: () => this.http.url('/tiles/lights/{z}/{x}/{y}.webp', undefined, true).replace(/%7B/gi, '{').replace(/%7D/gi, '}'),
            /** `{z}/{x}/{y}` template for scene tiles (MST1), or for the `mesh` overlay of ingested photogrammetry. */
            sceneTileUrlTemplate: (set = 'scene') => (set === 'mesh' ? this.http.url('/tiles/mesh/{z}/{x}/{y}.mst', undefined, true) : this.http.url('/tiles/scene/{z}/{x}/{y}.mst', undefined, true)).replace(/%7B/gi, '{').replace(/%7D/gi, '}'),
            /** URL of a polar cap image (azimuthal equidistant, pole at the centre, edge-midpoint latitude 84°). */
            capUrl: (layer, pole) => layer === 'imagery' ? this.http.url(`/tiles/imagery/caps/${pathPiece(pole)}.webp`, undefined, true) : this.http.url(`/tiles/terrain/caps/${pathPiece(pole)}.png`, undefined, true),
            /** Metadata of a raster mosaic: zoom range, version, member datasets by priority, cap URLs. Rejects with `unavailable` while the layer is empty. */
            rasterTileset: async (layer, o = {}) => this.http.get(`/tiles/${pathPiece(layer)}.json`, undefined, o),
            /** Imagery mosaic metadata (`/tiles/imagery.json`). */
            imagery: (o = {}) => this.http.get('/tiles/imagery.json', undefined, o),
            /** Scene tile metadata (`/tiles/scene.json`): always answers, with `status: 'unavailable'` while nothing is baked. */
            scene: (o = {}) => this.http.get('/tiles/scene.json', undefined, o),
            /** Elevation in metres at points (`null` where the elevation model has no value). */
            elevation: (points, o = {}) => this.http.get('/elevation', { points: points.map(p => formatLatLng(p)).join('|') }, o),
            /** URL of a static map PNG (the API may answer `unavailable`). */
            staticMapUrl: (p) => this.http.url('/static', {
                center: formatLatLng(p.center), zoom: p.zoom, size: p.size ?? '600x400', style: p.style ?? 'day',
                markers: p.markers?.map(m => formatLatLng(m.location) + (m.colour ? ',' + m.colour : '')).join('|'),
                path: p.path,
            }, true),
        };
        // ───────────────────────── Search ─────────────────────────
        this.search = {
            /**
             * `within`: only what is inside that place; `context`: the venue in view, whose places come first; `level`: the floor the user is on.
             * The request says `accepts=superseded`: this client knows the platform's mark of a superseded answer and drops such
             * an answer itself (the call then rejects as a cancelled one does: `aborted`, `details.reason: "superseded"`) — so the
             * platform may answer a keystroke the person has already replaced with that mark instead of working it out.
             */
            autosuggest: (p, o = {}) => this.http.get('/search/autosuggest', { q: p.q, near: near(p.near), bbox: box(p.bbox), limit: p.limit, within: p.within, context: p.context, level: p.level, lang: p.lang, accepts: 'superseded' }, o),
            /** `within`, `context` and `level` as on `autosuggest`. "X in Y" and "X near Y" are understood in `q`. */
            text: (p, o = {}) => this.http.get('/search/text', {
                q: p.q, near: near(p.near), bbox: box(p.bbox), category: p.category, openNow: p.openNow ? true : undefined,
                limit: p.limit, cursor: p.cursor, sort: p.sort, within: p.within, context: p.context, level: p.level, lang: p.lang,
            }, o),
            /** `within`: only what is inside that place, whatever the radius; `level`: with it, only that floor. */
            nearby: (p, o = {}) => this.http.get('/search/nearby', { near: near(p.near), category: p.category, radius: p.radius, limit: p.limit, within: p.within, level: p.level, lang: p.lang }, o),
            /**
             * Places of a category along a route's line. In a drive send `fromM` — where the vehicle is, in metres along
             * `geometry` from its first point — so that nothing behind it is answered, and `aheadM` only to look farther ahead
             * than the platform does by itself (the whole route). Both are read only by a platform that looks ahead; another
             * answers as ever.
             */
            alongRoute: (body, o = {}) => this.http.post('/search/along-route', body, o),
            geocode: (p, o = {}) => this.http.get('/geocode', { q: p.q, near: near(p.near), limit: p.limit, lang: p.lang }, o),
            /** `level`: the floor the point is on (0 the ground): inside a venue the innermost place on it answers. */
            reverse: (p, o = {}) => this.http.get('/reverse', { lat: p.lat, lng: p.lng, level: p.level, lang: p.lang }, o),
            categories: (o = {}) => this.http.get('/categories', {}, o),
        };
        // ───────────────────────── Places ─────────────────────────
        this.places = {
            /** By Mappls place id (`mp_…`) or Mappls Pin. */
            get: async (idOrPin, o = {}) => this.http.get(`/places/${pathPiece(idOrPin)}`, { lang: o.lang }, o),
            /** What a place holds — a mall's shops, an airport's terminals, a society's towers — floor by floor; its ways in and out with `role: 'access_point'`. */
            children: async (id, p = {}, o = {}) => this.http.get(`/places/${pathPiece(id)}/children`, { role: p.role, category: p.category, level: p.level, q: p.q, depth: p.depth, openNow: p.openNow ? true : undefined, near: near(p.near), limit: p.limit, cursor: p.cursor, lang: p.lang }, o),
            reviews: async (id, p = {}, o = {}) => this.http.get(`/places/${pathPiece(id)}/reviews`, p, o),
            /** Photos (dataset `places.photos`). */
            photos: async (id, o = {}) => this.http.get(`/places/${pathPiece(id)}/photos`, {}, o),
            /** Live parking bays and EV connector states (dataset `places.availability`). */
            availability: async (id, o = {}) => this.http.get(`/places/${pathPiece(id)}/availability`, {}, o),
            /** Availability for many places at once → keyed by place id. */
            availabilityBatch: (ids, o = {}) => this.http.post('/places/availability', { ids }, o)
                .then(r => {
                const out = {};
                if (Array.isArray(r?.items))
                    for (const it of r.items)
                        out[it.id] = it;
                else if (r?.items)
                    Object.assign(out, r.items);
                return out;
            }),
            /** Typical and current busyness (dataset `places.busy`). */
            busy: async (id, o = {}) => this.http.get(`/places/${pathPiece(id)}/busy`, {}, o),
        };
        // ───────────────────────── Features (Mappls ID) ─────────────────────────
        this.features = {
            /**
             * Resolve any Mappls ID. Merged ids answer with `status: 'merged'` and `mergedInto`. Pass `near` (the tapped
             * location) for features that exist only in map or 3D scene tiles — roads, buildings picked in the 3D world.
             */
            get: async (mid, p = {}) => {
                const { near: at, ...o } = p;
                return this.http.get(`/features/${pathPiece(mid)}`, { near: near(at) }, o);
            },
            list: (p = {}, o = {}) => this.http.get('/features', { bbox: box(p.bbox), class: p.class, limit: p.limit, cursor: p.cursor }, o),
            /**
             * The features at a point, nearest first, read from the top zoom of the base map (`GET /v1/features/at`). Use it
             * for a tap whenever the map is below the base tileset's top zoom (`maxzoom` of the TileJSON): there buildings are
             * drawn as merged blocks and roads as merged lines, so the id in the tile is not the feature the user tapped.
             * `layers` narrows the pick to the map layers of what was tapped (`['building']`, `['road']`).
             */
            at: (point, p = {}, o = {}) => this.http.get('/features/at', { point: near(point), layers: p.layers?.length ? p.layers.join(',') : undefined, radius: p.radius, limit: p.limit }, o),
        };
        // ───────────────────────── Fuel ─────────────────────────
        this.fuel = {
            prices: (p = {}, o = {}) => this.http.get('/fuel/prices', { near: near(p.near), city: p.city }, o),
        };
        // ───────────────────────── Street panoramas ─────────────────────────
        this.street = {
            /** GeoJSON lines where 360 imagery exists. */
            coverage: (p, o = {}) => this.http.get('/street/coverage', { bbox: box(p.bbox) }, o),
            nearest: (p, o = {}) => this.http.get('/street/nearest', { lat: p.lat, lng: p.lng, radius: p.radius }, o),
            pano: async (id, o = {}) => this.http.get(`/street/panos/${pathPiece(id)}`, {}, o),
            /** URL of one cube tile of a panorama (`pano.tiles` with `faces: 'cube'`). Level 0 is the coarsest. */
            panoTileUrl: (tiles, level, face, x, y) => tiles.url.replace('{level}', String(level)).replace('{face}', face).replace('{x}', String(x)).replace('{y}', String(y)),
        };
        // ───────────────────────── Immersive scenes ─────────────────────────
        this.immersive = {
            /** What an immersive engine needs to start: showcase cameras and paths, quality tiers, tile URL templates, status per layer. Always answers. */
            config: (o = {}) => this.http.get('/immersive/config', undefined, o),
            coverage: (p, o = {}) => this.http.get('/immersive/coverage', { bbox: box(p.bbox) }, o),
            scene: async (id, o = {}) => this.http.get(`/immersive/scenes/${pathPiece(id)}`, {}, o),
        };
        // ───────────────────────── Landmark models ─────────────────────────
        this.models = {
            /** Landmark models in a viewport. */
            list: (p = {}, o = {}) => this.http.get('/models', { bbox: box(p.bbox), limit: p.limit }, o),
            /** Metadata of the model attached to a building Mappls ID: placement, bounds, version, `.glb` URL. Rejects with `not_found` when there is none. */
            get: async (mid, o = {}) => this.http.get(`/models/${pathPiece(mid)}`, undefined, o),
            /** URL of the model file (glTF 2.0 binary: metres, +Y up, origin at the anchor on the ground). Pass `version` for an immutable URL. */
            url: (mid, version) => this.http.url(`/models/${pathPiece(mid)}.glb`, version ? { v: version } : undefined, true),
        };
        // ───────────────────────── Indoor venues ─────────────────────────
        this.indoor = {
            venues: (p, o = {}) => this.http.get('/indoor/venues', { bbox: box(p.bbox) }, o),
            venue: async (mid, o = {}) => this.http.get(`/indoor/venues/${pathPiece(mid)}`, {}, o),
        };
        // ───────────────────────── Push ingestion (secret key with `ingest` scope) ─────────────────────────
        this.ingest = {
            /** Batch upsert into a dataset. Server-side only: needs an `msk_…` key. */
            push: async (datasetKey, items, o = {}) => this.http.post(`/ingest/${pathPiece(datasetKey)}`, { items }, o),
        };
        // ───────────────────────── Pins ─────────────────────────
        this.pins = {
            encode: (p, o = {}) => this.http.get('/pins/encode', { lat: p.lat, lng: p.lng }, o),
            /** Accepts a Mappls Pin, a DIGIPIN, or `"lat,lng"`. */
            decode: (code, o = {}) => this.http.get('/pins/decode', { code }, o),
        };
        // ───────────────────────── Routing ─────────────────────────
        this.routes = {
            /** Directions. Throws `MapplsError` `no_route` / `out_of_coverage`. */
            directions: (body, o = {}) => this.http.post('/routes', body, walk(o)),
            optimize: (body, o = {}) => this.http.post('/routes/optimize', body, walk(o)),
            matrix: (body, o = {}) => this.http.post('/matrix', body, long(o)),
            isochrone: (body, o = {}) => this.http.post('/isochrone', body, long(o)),
            snap: (body, o = {}) => this.http.post('/snap', body, long(o)),
            elevation: (points, o = {}) => this.http.get('/elevation', { points: points.map(p => formatLatLng(p)).join('|') }, o),
        };
        /** Shorthand for `routes.matrix`. */
        this.matrix = (body, o = {}) => this.routes.matrix(body, o);
        /** Shorthand for `routes.isochrone`. */
        this.isochrone = (body, o = {}) => this.routes.isochrone(body, o);
        /** Shorthand for `routes.snap`. */
        this.snap = (body, o = {}) => this.routes.snap(body, o);
        // ───────────────────────── Transit ─────────────────────────
        this.transit = {
            stopsNearby: (p, o = {}) => this.http.get('/transit/stops/nearby', { near: near(p.near), radius: p.radius, limit: p.limit }, o),
            stop: async (id, o = {}) => this.http.get(`/transit/stops/${pathPiece(id)}`, {}, o),
            departures: async (id, p = {}, o = {}) => this.http.get(`/transit/stops/${pathPiece(id)}/departures`, p, o),
            /** Next arrivals at a stop, one entry per vehicle run, soonest first; each says whether it is live, scheduled or estimated. */
            arrivals: async (id, p = {}, o = {}) => this.http.get(`/transit/stops/${pathPiece(id)}/arrivals`, p, o),
            lines: (o = {}) => this.http.get('/transit/lines', {}, o),
            line: async (id, o = {}) => this.http.get(`/transit/lines/${pathPiece(id)}`, {}, o),
            plan: (body, o = {}) => this.http.post('/transit/plan', body, o),
            /** Service alerts of the live feeds that carry them; `items` is empty where there is none. */
            alerts: (o = {}) => this.http.get('/transit/alerts', {}, o),
            /** Live vehicle positions, each with its age (`status`, `ageS`); never simulated. */
            vehicles: (p = {}, o = {}) => this.http.get('/transit/vehicles', { bbox: box(p.bbox), line: p.line }, o),
            /** Fare quote (dataset `transit.fares`). */
            fareQuote: (body, o = {}) => this.http.post('/transit/fares/quote', body, o),
        };
        // ───────────────────────── Live layer ─────────────────────────
        this.live = {
            reports: (p, o = {}) => this.http.get('/live/reports', { bbox: box(p.bbox), types: p.types }, o),
            conditions: (p, o = {}) => this.http.get('/live/conditions', { lat: p.lat, lng: p.lng }, o),
            /** Measured speeds per road segment (dataset `traffic.speeds`); `estimated` when modelled. */
            trafficFlow: (p, o = {}) => this.http.get('/live/traffic/flow', { bbox: box(p.bbox) }, o),
            incidents: (p, o = {}) => this.http.get('/live/incidents', { bbox: box(p.bbox) }, o),
            /** Flood / waterlogging zones (dataset `flood.zones`). */
            flood: (p, o = {}) => this.http.get('/live/flood', { bbox: box(p.bbox) }, o),
            /** Signal phases and countdowns (dataset `roads.signals`). */
            signals: (p, o = {}) => this.http.get('/live/signals', { bbox: box(p.bbox) }, o),
            trafficSummary: (p, o = {}) => this.http.get('/live/traffic/summary', { bbox: box(p.bbox) }, o),
        };
        // ───────────────────────── Ask the map ─────────────────────────
        this.ask = (body, o = {}) => this.http.post('/ask', body, o);
        this.http = this.connect(options);
    }
    /** The transport this client sends through, made once, as the client is made. */
    connect(options) { return new Http(options); }
    get apiKey() { return this.http.apiKey; }
    /** API origin without `/v1`. */
    get baseUrl() { return this.http.origin; }
    get rateLimit() { return this.http.lastRateLimit; }
    /** Change the language used for all later requests. */
    setLang(lang) { this.http.lang = lang; }
    get lang() { return this.http.lang; }
    setDeviceId(id) { this.http.deviceId = id; }
}
/** Convenience factory: `createClient({ apiKey })`. */
export function createClient(options) {
    return new MapplsClient(options);
}
