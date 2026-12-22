# Turn Trainer

Rehearse a difficult turn in Bengaluru before leaving home. Choose a junction or enter your own route, compare alternatives and practise the decisions that matter.

## Start locally

Use Node.js 22 or later. On Windows, double-click **Start Turn Trainer.cmd**. On any platform, run `node server.mjs` and open the localhost URL it prints. The compiled UI and assets are included.

For connected routes, click **Mappls World** and enter a publishable key for a [Mappls World project](https://developers.mappls.world/). Allow the localhost origin in the project settings if required. The server stores the publishable key in the local user configuration folder, outside this repository. Use **Forget saved key** to remove it. Keep private keys out of the app.

## Try the demo

- Start **Beat the detour** at Domlur. Choose the left exit, inspect the two estimates, then rewind and take the flyover.
- Compare paths in **Parallel Universe**, race a previous decision in **Ghost Drive**, or try the rain and night settings.
- Open **Train my route**. Choose the MG Road example, compare 3D previews, review the difficulty score, and practise the recommended turns.

Mappls provides place search, car directions, alternative routes, geometry, time estimates, street maps, simulated navigation and the streamed 3D World. Photogrammetry depends on published coverage. The preset junction lessons use illustrated approaches and simulated streets. Rehearsal movement is simulated on all routes. Use this for practice before a trip. Follow current road signs when driving.

The coach learns from quiz answers locally with logistic regression and speaks prepared tips using installed voices. The browser saves the practice profile and Ghost Drive data locally.

For the feature guide and keyboard shortcuts see the [presenter guide](Presenter%20guide.md). For UI sources and rebuild steps see [ui/README.md](ui/README.md). Third-party notices are distributed with the assets.
