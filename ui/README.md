# Turn Trainer interface

Train My Route uses trip-ghost.tsx for both Ghost Drive launchers. ../assets/trip-ghost.js manages route identity, local replay history and timing. journey.js drives the recording and results. world-drive.js places both vehicles on the Mappls map. route-road.js handles fallback simulation. The shader in drive.js is shared with the original junction ghosts.

Comfort Routing renders in comfort.tsx. Trip options come from ../assets/trip.js. The two comparison panels use separate Mappls ImmersiveView instances with a shared playback clock in ../assets/mappls-compare.js. Each panel shows a real MapplsMap during initial loading or when 3D data is unavailable. Both views are destroyed on exit. The junction game stores the last run in ../assets/insights.js.

The route report, coach settings and in-drive captions live in coach.tsx and ../assets/coach.css. The local model and speech controls live in ../assets/coach.js, loaded before shell.js. The route planner and 3D drive share the same coach instance. Rebuild after changing TSX files.

The HTML loads compiled assets directly. Node.js 22+ and npm are only needed for rebuilding the React controls or captured scene renderer. In this folder run `npm install` and `npm run build`. Styles for the game canvas and responsive compositions live in ../assets/skin.css.

The components in components/ are from the shadcn/ui new-york-v4 registry with local cn and individual Radix package imports. They use Tailwind 4 and the tokens in theme.css. shell.tsx mounts the controls before the simulator attaches its listeners. The controller modules handle state and rendering for WebGL and routes. The game does not require a browser CDN.

The build also bundles photogrammetry.js as a lazy ES module. The coverage query in ../assets/captured-road.js selects a Mappls Immersive Scene only within its bounds. The captured layer becomes visible when the 3D Tiles renderer finds a surface beneath the car. Regular Mappls World remains available without a captured mesh.

## Maps and turn guidance

The shipped app loads Maps GL 1.7.1 from ../assets/maps/ on demand. To update the package, change the pinned dependency and rebuild. Keep the distributed licence, notice and dynamic chunks with the entry point. No new API key or location permission is required. The Mappls project must have access to styles, tiles, search, directions and the 3D World.

The React RouteMap component mounts the preview for route selection and turn review. ../assets/navigation.js owns the SDK instances. The exact directions route supplied to MapplsMap is passed to MapplsNavigation. The driving controller advances the SDK simulation using seek(distance / course.length), holds the SDK clock paused, reads the progress snapshot, and keeps the practice timer separate. The SDK does not request GPS. Native speech is disabled so the coach controls prompts. The simulator overlay and route diagram still work if the map is unavailable.

