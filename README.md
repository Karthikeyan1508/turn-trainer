# Turn Trainer

**Drive it before you drive it.** Practise the hardest turns on a Bengaluru trip before you leave home.

[**▶ Download the 3-minute demo with sound**][video] · [Optional English captions][captions] · [Run locally](#run-locally)

[![Demo preview showing the Domlur fork, two possible exits, route alternatives, simulated rain and a Ghost Drive replay](docs/demo/preview.gif)][video]

*The preview is silent. The [full walkthrough][release] includes narration, the coach’s voice and the app’s audio cues. MP4 · 1080p · 132 MB*

## Why we built it

You’re coming from Koramangala, heading to Indiranagar. At Domlur, do you take the left exit or stay on the flyover? By the time you recognise the right road, a concrete divider may already separate you from it.

That’s a frustrating way to learn a new commute, especially for a delivery rider on a first shift or a driver crossing an unfamiliar part of the city. Turn Trainer lets you make the decision at home, see where both roads go, and try again.

| Which road would you take? | What does a wrong turn cost? |
| --- | --- |
| [![Illustrated Domlur approach with A for the left exit and B for the flyover](docs/demo/domlur.jpg)](docs/demo/domlur.jpg) | [![Mappls estimates of 6 minutes 24 seconds via the flyover and 9 minutes 57 seconds via the exit](docs/demo/detour.jpg)](docs/demo/detour.jpg) |

In this recorded run, Mappls estimated **3 minutes 33 seconds extra** for the left exit to the same destination on 100 Feet Road. That difference applies to these two routes at the time of recording. Estimates change.

## Rehearse your own route

1. **Choose a drive.** In **Train my route**, enter places or coordinates, or try **MG Road → Mappls Builder Night**. Comfort Routing ranks the available routes using time, difficulty and preferences such as wider roads or fewer flyovers.
2. **Find the tricky turns.** The Route Difficulty Scanner highlights up to five decisions. In the example below, it analysed 13 decisions on a 4.5 km trip. Pick a numbered pin to hear a clue.
3. **Test your memory.** Take the quick quiz, practise three key turns or drive the full route in 3D. The map hides during a question. Review your answers, retry missed turns or race your previous run in Ghost Drive.

| Comfort Routing | Two approaches in Mappls World |
| --- | --- |
| [![Four MG Road routes with a faster 18-minute drive and an easier 20-minute alternative](docs/demo/comfort-routing.jpg)](docs/demo/comfort-routing.jpg) | [![Side-by-side Mappls World previews of Jogupalaya Main Road and 3rd Main Road](docs/demo/compare-3d.jpg)](docs/demo/compare-3d.jpg) |
| **Difficulty Scanner and AI Driving Coach** | **Ghost Drive** |
| [![A score of 92 out of 100, five practice turns and a coaching tip about two close turns](docs/demo/route-scanner.jpg)](docs/demo/route-scanner.jpg) | [![A blue car replays the previous attempt beside the current car on MG Road](docs/demo/ghost-drive.jpg)](docs/demo/ghost-drive.jpg) |

## Try the Bengaluru challenges

Start **Beat the detour** to test yourself at Domlur, Hebbal and KR Puram. Rewind a decision and take the other branch. The score keeps your first choice.

| Parallel Universe | Nightmare Mode |
| --- | --- |
| [![Simulated left exit and flyover playing side by side with Mappls time estimates](docs/demo/parallel-universe.jpg)](docs/demo/parallel-universe.jpg) | [![Driver view through a rain-covered windscreen in the night simulation](docs/demo/nightmare.jpg)](docs/demo/nightmare.jpg) |
| Watch both choices play out, then compare their routes to the same destination. | Try the fork in darkness and rain, or switch to rush hour, morning fog or monsoon. |

## What Mappls powers

| Integration | What you see |
| --- | --- |
| [Search and directions](assets/trip.js) | Place suggestions, alternative driving routes, road names, turn instructions, distances and estimated times. |
| [Waypoint comparisons](assets/challenge.js) | A waypoint sends the alternative route down the other branch while keeping the destination fixed. |
| [MapplsMap and MapplsNavigation](assets/navigation.js) | Selectable routes, practice pins, an expandable map and guidance that updates as the simulated car moves. |
| [Mappls World](assets/world-drive.js) | Streamed 3D roads and buildings with driver and chase cameras. [Two independent views](assets/mappls-compare.js) let you compare routes side by side. |
| [Immersive Scenes](assets/captured-road.js) | The app checks for published photogrammetry along the route. The recorded MG Road segment had no published capture, so the demo shows the standard 3D World. |

Vehicle movement is simulated. The preset junction lessons use illustrated approaches and modelled streets. Their weather and traffic effects do not change the Mappls estimates. Use Turn Trainer for **pre-trip practice**. Follow current signs and road conditions when driving.

## How the AI coach learns

The [coach](assets/coach.js) uses **online regularised logistic regression** in the browser. After each quiz answer, it updates its estimate of how likely you are to remember a turn. It considers the turn type, direction, nearby decisions and narrow-road flags. If you keep missing gentle left turns, similar turns can move up your practice list.

- **Difficulty** uses a separate 100-point formula for the hardest manoeuvre, decision load, closely spaced turns and turn density. The score describes rehearsal difficulty. It cannot predict accident risk.
- **Coaching** uses prepared tips in English, Hindi, Kannada and Hinglish. Installed device voices read them aloud when available. No generative AI service or separate AI key is needed.
- **Local storage** keeps model weights, answer counts and ghost runs in your browser. Mappls receives place searches and routing requests. Turning the coach off pauses learning.

## Run locally

Use Node.js 22 or later and a WebGL-capable browser. The compiled app is included.

```sh
git clone https://github.com/Karthikeyan1508/turn-trainer.git
cd turn-trainer
node server.mjs
```

On Windows you can also double-click **Start Turn Trainer.cmd**. Open the localhost address printed in the terminal.

The three preset junctions work offline. For personal routes and streamed maps, select **Mappls World** and enter a publishable key from your [Mappls project](https://developers.mappls.world/). Allow the localhost origin if your project restricts websites. The server saves the key in your local user configuration folder outside the repository. **Forget saved key** removes it.

[Presenter guide and shortcuts](Presenter%20guide.md) · [UI source and build instructions](ui/README.md) · [Third-party notices](assets/ui-licenses.txt)

[video]: https://github.com/Karthikeyan1508/turn-trainer/releases/download/demo-v1/turn-trainer-demo.mp4
[captions]: https://github.com/Karthikeyan1508/turn-trainer/releases/download/demo-v1/turn-trainer-demo.srt
[release]: https://github.com/Karthikeyan1508/turn-trainer/releases/tag/demo-v1
