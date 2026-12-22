# Los Pacifica · Darius Cole (mobile open-world prototype)

An original GTA-style third-person prototype built with Three.js for Android
phones and hosted on GitHub Pages. It is inspired by the genre only: the city,
character and branding are original.

## Project layout

```
index.html              HTML shell, HUD, import map (Three.js from CDN)
css/style.css           HUD, joystick, buttons, overlays
js/main.js              Entry point, renderer, game loop, quality switching
js/config.js            All tuning values and quality presets
js/world.js             Procedural city: roads, blocks, buildings, shops, parks, trees, lamps
js/environment.js       Sun, sky, fog, day/night cycle, window and lamp glow
js/traffic.js           Instanced traffic on the road lanes
js/character.js         GLB loader, AnimationMixer, one-shot blocking logic
js/player.js            Movement, jump/landing, punch, sit, lie, collisions
js/camera.js            Smooth third-person camera
js/controls.js          Touch joystick, camera drag, buttons, keyboard fallback
js/ui.js                Loading bar, error banner, clock, quality switch
blender/generate_darius_cole.py   Builds the character, rig, 10 clips and character.glb
models/                 Put character.glb here (generated, not shipped)
textures/ animations/ audio/      Notes only; see the README in each folder
```

## 1. Generate the character (required)

You need Blender 4.2 or newer on a desktop computer.

1. Open a terminal in the project root.
2. Run `blender --background --python blender/generate_darius_cole.py`.
3. Confirm the console prints the ten clip names, a height of about 1.8 m, and a
   triangle count. Then confirm `models/character.glb` exists.

If Blender reports an API error, note the Blender version and the line number.
The script was written against the Blender 4.x Python API but has not been run
in this environment, so the first run is the real test.

## 2. Run locally

Modules and the GLB need an HTTP server. Opening `index.html` directly from the
file system will not work.

    python3 -m http.server 8000

Open `http://localhost:8000`. Use the keyboard on desktop: WASD or arrows move,
Shift runs, Space jumps, F punches, C sits or stands, L lies or gets up, Q and E
rotate the camera.

## 3. Deploy to GitHub Pages (HTTPS)

1. Create a GitHub repository and push the contents of this folder to the root
   of the `main` branch, including `models/character.glb` and `.nojekyll`.
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, then
   `main` and `/ (root)`, and save.
4. After a minute the site is at `https://<your-user>.github.io/<repo>/`.

Three.js is loaded from jsDelivr at a pinned version (0.160.0). An internet
connection is needed on first load. To play offline, download the three.js
`build/three.module.js` and `examples/jsm` files into a `vendor/` folder and
change the import map in `index.html`.

## 4. Test on the Infinix SMART 9

1. Open the HTTPS Pages URL in Chrome.
2. Start on **LOW**. The game picks LOW by default on phones with four or fewer
   cores or 3 GB of memory or less.
3. Step up to MED or HIGH only if the frame rate holds while walking and running.
4. Use the in-game quality buttons. Your choice is saved on the device.

## Controls

| Control | Touch | Keyboard |
|---|---|---|
| Move | Left joystick | WASD / arrows |
| Camera | Drag anywhere on screen | Q / E |
| Run | Hold RUN | Shift |
| Jump | JUMP | Space |
| Punch | PUNCH | F |
| Sit / stand | SIT (toggle) | C |
| Lie / get up | LIE (toggle) | L |

Sitting and lying lock movement. Punching and landing lock movement until the
clip finishes. Jumping can steer in the air with reduced control.

## Animation clip names

`Idle`, `Walking`, `Running`, `Jumping`, `Landing`, `Sitting`, `StandingUp`,
`Punching`, `LyingDown`, `GettingUp`. `js/character.js` looks these up by name,
so keep the names if you re-export the character from Blender.

## Performance design

- City geometry is merged into one mesh per block and material, so the city
  needs only a few dozen draw calls.
- Level of detail: each block has a core group (ground and buildings) and a
  detail group (trees, lamps, awnings). Detail is hidden beyond
  `detailDistance`, and whole blocks are hidden beyond `drawDistance`.
- Quality presets (`js/config.js`) control render scale, shadows, shadow map
  size, draw distance and traffic count.
- Traffic uses one InstancedMesh.
- Textures are generated on canvas at 256 px or smaller. No image files are
  shipped.

## Known limitations (read before testing)

- **Not run end to end.** The JavaScript passes syntax checks, and the Blender
  script passes a Python syntax check. Neither has been executed in Blender or a
  browser yet. Expect to adjust tuning values on the first real run.
- **The character is stylised.** It is procedurally modelled, with proportions
  that match a 1.85 m adult, but it has no photographic face detail, no hair
  strands, and no textures. For a realistic face, sculpt the exported mesh and
  keep the bone names.
- **Clothing is unbranded.** The reference image shows swoosh logos. Those were
  deliberately left out to avoid trademark issues in a commercial release.
- **Vehicles are boxes.** Traffic cars do not stop at lights and do not collide
  with the player.
- **No NPCs, missions, weapons or audio** are included. The brief asked for a
  prototype foundation, and these are the natural next layers.
- **Collisions are simple.** Buildings and trees are axis-aligned boxes. The
  player cannot climb them, and the city edge is a hard boundary set in
  `js/world.js`.
