# Runaway Cart

A 3D arcade game for the browser. Stand on the back of a shopping cart and ride it through a busy supermarket parking lot, dodging cars, shoppers and cones, before the ice cream melts.

[Play it here](https://runaway-cart.vercel.app)

## Controls

| Action | Keyboard | Touch | Controller |
| --- | --- | --- | --- |
| Steer | Left / Right, or A / D | Slide a thumb | Left stick or d-pad |
| Kick for speed | Up, W or Space | Hold Kick | A / Cross, RB or RT |
| Brake | Down or S | Hold Brake | B / Circle, X / Square, LB or LT |
| Pause | P or Esc | Pause button | Start |
| Mute | M | Sound button | Y / Triangle |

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
- `js/analytics.js`: PostHog page views, visit length and run events, sent only from runawaycart.com
