# survival-game-20261130

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/JohnyKucel/survival-game-20261130/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/JohnyKucel/survival-game-20261130/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Ember Isle — a lone keeper survives on a tidal ember-isle. By day gather driftwood, shells, berries and fresh water; craft a campfire, a shelter and a torch; before dark raise a signal fire. At night mist-wraiths rise from the tide and only firelight is safe. Eat to keep hunger up, keep health up, and survive until dawn beside the signal fire to be rescued.

## Run it

```sh
python3 -m http.server 8000 --directory game
```

Then open http://localhost:8000/ in desktop Chrome. No build step, no network requests — the game is static files under game/.

## Play

- Move: WASD or arrow keys (or click a spot to walk there)
- Gather: E near driftwood, shells, berries, stone or the spring (or click the resource)
- Eat a berry: Q
- Attack / swing club: Space or click
- Build menu: B, then 1 campfire, 2 shelter, 3 signal fire, 4 torch, 5 club
- Light the signal fire: F when standing next to it
- Mute: M

Win by lighting the signal fire and surviving until dawn. Lose if health reaches zero.

---

<sub>Entered on [make.fun](https://make.fun/?ref=jy3a6hm3&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
