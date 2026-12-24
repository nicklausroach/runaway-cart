# Runaway Cart

A 3D arcade game for the browser. Stand on the back of a shopping cart and ride it through a busy supermarket parking lot, dodging cars, shoppers and cones, before the ice cream melts.

[Play it here](https://claude.ai/artifact/QPZdfBSL2vqLPyh8MDqd19)

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Steer | Left / Right, or A / D | Slide a thumb |
| Kick for speed | Up, W or Space | Hold Kick |
| Brake | Down or S | Hold Brake |
| Pause | P or Esc | Pause button |
| Mute | M | Sound button |

## Run it locally

There is no build step. Serve the folder and open http://localhost:8000:

```sh
python3 -m http.server 8000
```

Three.js and the web fonts load from CDNs, so you need an internet connection.

## Code

- `index.html`: page, styles, HUD and menus
- `js/game.js`: game loop, physics, obstacles, scoring, camera and lighting
- `js/models.js`: 3D models and textures, all generated in code
- `js/ragdoll.js`: crash physics
- `js/audio.js`: synthesised music and sound effects
