# Turn Trainer · Bengaluru

## Which Mappls SDKs does Turn Trainer use?

Turn Trainer uses all three [Mappls World web packages](https://developers.mappls.world/docs/sdk/web-quickstart) in Train My Route and Ghost Drive.

- `@mapplsworld/sdk` supplies place search, driving directions with navigation detail, route alternatives and Immersive Scenes coverage.
- `@mapplsworld/maps-gl` supplies [MapplsMap and MapplsNavigation](https://developers.mappls.world/docs/sdk/maps-gl). The map displays route alternatives and numbered practice turns. Navigation calculates upcoming manoeuvres, road names, remaining distance and estimated travel time from the selected route.
- `@mapplsworld/immersive` streams the Mappls 3D World and places the sedan on it. Three.js renders the blue replay using the camera pose and road elevation.

The rehearsal controls the navigation simulation by distance along the route. The app never requests device GPS. Time on the map is estimated road travel time, independent of rehearsal speed. The coach handles audio, keeping native navigation speech off to avoid speaking over questions. The mini-map is hidden during a quiz.

### Show all three in under a minute

1. Open **Train my route** and choose **MG Road → Mappls Builder Night**. Tap a route line or its card. Show the route label, time and difficulty. The **Diagram** button switches to a simplified line drawing. **Street map** restores the map.
2. Choose **Review practice turns**, then tap a numbered marker. Use the aim icon to fit the full route again. Select **Drive in 3D** or **Ghost Drive**. Point out the moving arrow on the Mappls navigation map. The first street loads while you choose a route and the view switches automatically to **Mappls World** when ready. The rehearsal slows before the first question during loading.
3. Press **M** or tap the small map to pause your drive and inspect the route. **Follow** centres on the current vehicle. **Full route** fits the entire trip. Press **M** or **Esc** to return. Use **V** for the driver camera.
4. In a regular drive, switch **Quiz off** for visible turn instructions. Drag the timeline and point out how the map, next turn and remaining time change. In Ghost Drive, use **Next turn** so the recording stays comparable.

The street map and the immersive world load independently. A diagram can stand in for the street map if its style or SDK fails. The separate simulated street view can stand in for missing 3D terrain. The practice questions and previous answers still work with these fallbacks. New routes require a connected Mappls account.

Show **Photogrammetry** only when the in-drive status displays that label. Regular 3D buildings alone do not indicate captured imagery. Coverage depends on the route and Mappls project.

## Ghost Drive on your own route

1. Open **Train my route**, choose two places or enter coordinates and select **Scan route**. Pick any available path. The blue **Ghost Drive** button starts the full route. **Key turns** jumps between up to five selected approaches. Both buttons are also available under **Review practice turns**.
2. Complete a first run to record it. Press **N** to reach the next approach or question and use **A**, **B** or **C** to answer. Choose **Finish** after the final answer to skip the remaining road. Routes with no questions record playback time instead. The car follows the planned path automatically.
3. Choose **Race this run** or reopen the same path later. Look for the blue ghost on its route number. The previous car appears in the neighbouring lane. Orange markers in the full-route timeline show earlier mistakes. The clock compares decision times, excluding time spent in coach settings or a hidden tab. At the finish, open **Review each turn** for accuracy and response times.
4. For the venue demo, take the path through Cambridge Road. Choose **Straight** there on the first run. On the second run choose **Turn right** if that is still the Mappls instruction. Let the turn play without skipping and look for the previous miss label. Use **V** to switch views and the weather menu to try the run at night in rain.

The Mappls World drive uses a sedan on the selected route. The ghost stays to one side for visibility. Prior missed answers appear as labels. The separate simulation can illustrate a missed branch at modeled intersections.

Full and key-turn runs share the latest completed recording for each exact path and practice set. A route change can require a new first run. Leaving early or retrying individual misses preserves the last complete result. The browser stores up to 12 route ghosts, with route identifiers, progress samples, answers and times. The trash button beside a saved ghost removes it.

## Two minutes with Ghost Drive and Comfort Routing

Start Turn Trainer and connect Mappls as described under **Run the demo**. Try the venue route and the 3D previews once to warm up the browser. Keep the city schematic available if the streamed view is slow.

| Time | Show | Say |
| --- | --- | --- |
| 0–25 s | Choose **Domlur Flyover** and **Ghost Drive**. Take **A**. | “I took the left exit on the way here. What did that decision cost?” Read the current estimate if available. |
| 25–50 s | Choose **Race this attempt**. Pick **B**. Watch the blue car take the previous exit. | “That's my first decision replaying beside me. This time I got the turn right.” Show the recorded decision times. |
| 50–75 s | Show Parallel Universe at Domlur. | “Watch what each decision does at the divider.” |
| 75–105 s | Exit the split view. Open **Train my route → MG Road → Mappls Builder Night**. Compare the fastest and recommended paths. | “How much extra time would you spend to avoid a confusing turn?” Read the actual travel time and difficulty for each route. |
| 105–120 s | Choose **Compare in 3D**, then **Train this route** on one side. | “Mappls gives us the routes. The coach helps you choose one and rehearse the decisions before you leave.” |

### How the three features work

- **Ghost Drive** covers Hebbal, Domlur and KR Puram. The first solo 3D choice saves a baseline per junction. Later runs use the recorded approach samples, decision time and branch. The ghost is offset into an adjacent lane and the visual gap is limited so both cars stay in frame. The result shows the measured times. A retry replaces this round's scored answer in Ghost Drive. The other challenges retain their first-choice scores. Use **V** for the driver camera on the approach. Use **R** on the result for another attempt.
- **Comfort Routing** requests up to three Mappls alternatives. When one route comes back for a journey over 1 km, the app also tries a main-road preference with narrow roads and U-turns discouraged. It removes duplicate geometry. Routes with lower difficulty, lower estimated time and fewer predicted mistakes rank higher. **Preferences** changes the penalties for mapped flyovers, narrow segments and U-turns. Familiar turns are incoming and outgoing road names answered correctly during this tab's session. These preferences affect ranking only. Coverage of road attributes varies. Select two paths in succession to compare the last two selections. Each panel streams its own Mappls World scene at a priority practice turn. If both routes prioritise the same junction, the comparison looks for turns on separate stretches of road. The car movement is a rehearsal. The 2D Mappls map and arrow appear while the world loads or if 3D is unavailable. Wait for both **Mappls World · 3D** labels before showing the street scenes. Use **Retry 3D** if needed. Choose **Train this route** for the detailed report or **Drive in 3D** on the comparison page to follow the selected route. If only one path is available, training still works.

Ghost samples and the learning profile are stored locally. No separate AI credentials are needed. Personal trip searches and routing requests use Mappls. Vehicle motion is simulated. Use the app for pre-trip rehearsal only.

## Train my route · Route Difficulty Scanner and AI Driving Coach

For a one-minute demo, open **Train my route** and choose **MG Road → Mappls Builder Night** once Mappls is ready. You can also enter two places and choose **Scan route**. Select the fastest route and **Review practice turns**.

1. Open **Score details**. Show which manoeuvres make this drive tricky. Select a numbered pin to hear its clue using the speaker button.
2. Choose **Practise 3 key turns**. The car skips long straight sections and rehearses up to three recommended approaches in route order. The time estimate excludes time spent answering. Use **N** to reach the next decision quickly.
3. At Old Madras Road, pick **Straight** if the route calls for **Bear left**. Let the coach explain the slight bend and show the car taking it. Complete the run and select **Retry missed turns** to practise only the mistakes.
4. Open the sliders beside **AI coach** to preview speech or choose **Text**. English, Hindi, Kannada and Hinglish cues are available. Speech uses installed voices, including an English voice for Hinglish. The app shows captions when a matching voice is unavailable.

The scanner uses all supported Mappls decisions before selecting up to five practice turns. Its 100 points cover the hardest manoeuvre (35), weighted decision load (30), pairs within 160 metres (20) and turn density (15). The result estimates rehearsal difficulty. It excludes live traffic and weather and cannot predict crash risk.

The coach learns from both the quick quiz and 3D answers. A small logistic regression model adjusts practice priorities by turn type, direction, nearby decisions and narrow-road flags. It selects prepared cues using route details and prior mistakes. The route score stays independent of your history. The browser saves model weights, answer counts and settings locally. **Off** pauses learning and **Reset learning** clears the profile while keeping language and mode. No separate AI key is required.

## Parallel Universe and Nightmare Mode

1. Select **Domlur Flyover**. Open **Clear** and choose **Nightmare**. Start **Parallel Universe**. The first round uses your selected junction.
2. Press **V** to switch between chase and driver views. In rain, the driver view includes wipers. Ask the audience to pick A or B. Both roads play together. Time estimates appear when Mappls returns two valid routes.
3. Pause or drag the timeline to examine the split. **N** skips to results. Try **Rewind** for another attempt.
4. In Train my route use the weather menu to change light and conditions on the Mappls drive or the simulated streets.

Both cameras replay a modeled fork. The animated overview uses the two complete Mappls paths and estimated total durations, with progress approximated by distance. The simulated weather and traffic do not change those estimates. Offline, the split runs without the full route chart or times.

## Run the demo

1. Extract the ZIP. On Windows, launch **Start Turn Trainer.cmd** with Node.js installed (22 or newer recommended). On macOS or Linux, run `node server.mjs` in this folder. Open the address printed in the terminal, normally http://localhost:4173/ or http://localhost:4174/ if busy.
2. Wait for **Mappls World · Ready**. Click that label to confirm how many routes loaded. The app reconnects with your saved publishable key on this computer. For a different computer, use **Mappls World** to enter a publishable key from your [Mappls project](https://developers.mappls.world/docs/quickstart). If site restrictions apply, allow the localhost origin shown in the terminal. The app saves it in a local text file in `%LOCALAPPDATA%\Turn Trainer` on Windows. Click **Forget saved key** to clear it. The archive excludes credentials.
3. Press **F** for full screen. Press **C** or click **Beat the detour**. The first challenge always starts at Domlur. Tap an A or B marker on the road or use the matching key. On a result, **R** rewinds the decision, **Space** advances and **Esc** exits to practice. **M** toggles the chimes. Play the first round once to warm up the 3D renderer and route comparison, then exit. Start your pitch on the question screen.
4. If the network fails, use the local routes. You can also open **index.html** directly to run all three rehearsals offline. Use a WebGL-enabled browser with hardware acceleration. Try it once on your presentation laptop before going on stage.

### Rehearsing a personal trip

Wait for **Mappls World · Ready**. Select places from suggestions or enter decimal latitude and longitude separated by a comma. The swap button reverses the endpoints. The two example drives use the same live directions service. Searches and driving requests are sent to Mappls. The app keeps the route in the tab’s memory.

Choose **Drive in 3D** to rehearse the whole route. The car follows the Mappls route automatically. Click a play icon beside a numbered turn to begin on its approach. **Next turn** jumps ahead, which is useful for a long commute. When the question appears, tap a choice or use **A**, **B** or **C**. The car then demonstrates the planned route, even if you chose another direction. The score counts the turns you answered. **Quick quiz** opens a separate diagram exercise with missed-turn retries.

| Control | During your 3D drive |
| --- | --- |
| Camera or **V** | Switch chase and driver views |
| **Space** | Pause or resume |
| **N** | Jump to the next practice turn, or the next maneuver when the quiz is off |
| **Quiz off** | Follow lime arrows without questions |
| **1×** | Open the speed menu and choose 1×, 2×, 4× or 8× playback |
| Timeline or **← / →** | Seek to any point or move by 50 metres |
| **R**, **F**, **Esc** | Restart, toggle full screen, return to the overview |

Mappls 3D starts automatically for both Drive in 3D and Ghost Drive. The cube button switches to simulation or retries Mappls. Captured 3D appears only inside published photogrammetry scenes with usable tiles. The regular 3D World can be available without captured scenes. If street data fails to load, the app switches to simulation. Road heights and building coverage can vary, especially around flyovers.

The trainer prioritizes forks, ramps, complex turns and nearby maneuvers, then orders up to five distinct decisions by distance. You can still drive a route with no quiz questions.

## Solo pitch

**0–15 seconds · Press C and hand a judge the decision**

“Imagine you're running late for this very event. You're coming from Koramangala. At Domlur, which road gets you to this room faster? A for the left exit, B for the flyover.” The car waits before the divider.

**15–40 seconds · Enter their choice**

Let the camera rise. “Here's your car. Both routes end at the same building. Let's see how much that one decision changes the trip.” Read the difference on screen. Tap the small route diagram to expand the two paths and their Mappls estimates. Close it with **Esc**. When the app says practice mode, use the highlighted branches to explain the turn and skip the time claim.

**40–65 seconds · Press R and take the opposite branch**

“You can rewind a bad turn here. On the road, you have to drive it. Mappls calculates two routes from the same start to the venue. We put a waypoint on the other branch and compare the estimates. Turn Trainer recreates the decision in 3D so you can practise it before you leave.”

**65–100 seconds · Press Space for Hebbal, then again for KR Puram**

“Now change the destination. From the airport toward Nagawara, which side of the divider?” Ask which way to go. Then try the bridge toward Hoskote. The correct sequence is **B, A, B**. Press **Space** on the final comparison to show first-attempt results. **Review miss** opens the first missed junction in practice mode.

**100–115 seconds · Close**

“Picture a new delivery rider rehearsing the three hardest turns before their first shift. I'd test this against a standard route preview and measure wrong turns on the first delivery the next day.” If time is tight, close after Domlur.

## What the numbers mean

Domlur uses the coordinates from the [Builder Night listing](https://luma.com/hs1ahssl) for the venue on 100 Feet Road. The other rounds end at local checkpoints beyond the fork. Each comparison uses the Mappls car profile and a waypoint on the alternate road. These are estimates for two specific paths. Actual travel times and available routes can change. The coloured lines in the small diagram use the returned polylines. The preset junction exercise uses a simulated road scene. Offline play omits estimates.

The challenge requests two additional routes for Domlur and one for each other junction on first play. The results are reused in memory for the current connection so rewinds compare the same estimates. Reloading requests fresh data.

## Practice mode

Click the location at the top or use the number keys. Choose a branch, then press **Space** for the 3D rehearsal. Switch cameras, pause or drag the timeline to examine the fork. The separate **Mappls 3D** button streams the provider's world. Save it for questions if the connection is slow.

| Shortcut | Approach | Exercise | Mappls route in testing | Rehearsal |
| --- | --- | --- | ---: | ---: |
| 1 | Hebbal from the airport | A · Left exit toward Nagawara | 749 m | 394 m |
| 2 | Domlur from Koramangala | B · Flyover toward Indiranagar | 736 m | 376 m |
| 3 | KR Puram from Tin Factory | B · Bridge toward Hoskote | 1,060 m | 448 m |

**Drive in 3D** uses Three.js and a smoothed section of the Mappls route when connected. The offline paths are hand-authored. The approach images are AI-generated. The lane layouts, fork positions, elevations, buildings, bridge details, lighting and traffic are simulated for the lesson. They are illustrative and unsuitable for real-time navigation. Follow current signs and local traffic guidance.

The rehearsal moves eight vehicles in fixed lanes. A separation check protects against unexpected bends. In tests at 10 cm intervals across all six connected and local paths, the nearest pair of vehicle centres remained over 11.6 m apart. No spacing check needed to suppress a vehicle.

**Mappls 3D** uses the [Mappls World web SDK](https://developers.mappls.world/docs/sdk/web-quickstart) and [immersive map](https://developers.mappls.world/docs/guides/3d-world). The camera moves while the simulation clock stays paused. Objects and map coverage in this view come from the provider and can differ from the rehearsal.

Background reading includes the [Hebbal traffic advisory](https://indianexpress.com/article/cities/bangalore/bengaluru-airport-road-ballari-road-traffic-diversion-18-months-flyover-construction-10952352/), [Domlur flyover approaches](https://www.deccanchronicle.com/nation/current-affairs/300319/its-a-nightmare-on-domlur-flyover.html) and [KR Puram bridge traffic](https://timesofindia.indiatimes.com/city/bengaluru/k-r-puram-bridge-gets-automated-traffic-signal/articleshow/65466363.cms). Route alignment cross-checks used [OSRM](https://project-osrm.org/) and [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright).





