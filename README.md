# Hundeskoven

[Walk with Sunny](https://scyheidekamp.github.io/hundeskoven/)

Follow a golden retriever through the woods at golden hour. Sunny leads the way to his favorite places, his friends and a ball tucked away in the grass.

## Controls

- Choose **Follow me** or **Show me** to follow the trail. Press Space to pause or continue.
- Walk with WASD or the arrow keys. Hold Shift to run. Drag to look around or press R to face Sunny.
- On a touchscreen, drag the thumbstick to walk and push to the edge to run. Swipe to look around and double-tap to face Sunny.
- Pick up Bally with a tap, a click or E. This adds it to the Fetch menu alongside Stick for the rest of the walk.
- Press G or use the GI control to compare the scene with and without diffuse bounce lighting. Music and nature sounds have separate switches.

## Rendering

A worker builds a voxel irradiance volume for the static forest at startup. A custom two-bounce lighting pass combines this volume with the animated scene, directional shadows, stream reflections and a tone-mapped HDR buffer. Moving animals receive the bounced light.

Desktop browsers use the full-resolution meshes and textures. Touch devices use lighter assets and adaptive rendering. Use [desktop quality](https://scyheidekamp.github.io/hundeskoven/?quality=desktop) or [mobile quality](https://scyheidekamp.github.io/hundeskoven/?quality=mobile) to override automatic selection.

## Run locally

Serve the repository root with `python3 -m http.server 8734 --bind 127.0.0.1` and open [the local game](http://127.0.0.1:8734/). Use a browser with WebGL 2 and floating-point color attachments. The game includes its dependencies and needs no build step.

## Credits

Hazel is based on [Nutty Squirrel](https://sketchfab.com/3d-models/nutty-squirrel-575a72da90a64b359940e7accac25c94) by [restore50](https://sketchfab.com/restore50), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The adaptation adds rigging, new animations, adjusted shading and a reduced mobile mesh. See the [original credit](assets/Nutty-Squirrel-license.txt).

Scanned forest materials, fir tips and the HDR environment come from [Poly Haven](https://polyhaven.com/license). The game uses [Three.js](vendor/three/LICENSE). Sunny combines a golden retriever mesh with a Labrador animation rig. The deer come from Animated Animals 1.0.
