# arcade-game-01dec

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/encoderrrr/arcade-game-01dec/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/encoderrrr/arcade-game-01dec/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

Entry for the [make.fun "Make the best arcade game" bounty](https://make.fun/bounty/best-arcade-game-20261201-2000).

## The game

**Lantern Keep** is a complete arcade game in a dark arena. You are a little
lantern with a warm flame; the night is full of golden embers and violet
shades that hunt your light.

- **Catch the embers** — touch a golden ember to bank it. Quick catches in a
  row build a combo multiplier up to ×5.
- **Risk pays triple** — an ember burning close to a shade is ringed in red
  and worth three times as much. Take the risk, or play it safe.
- **Flare when they close in** — Space or click fires a shockwave that bursts
  the shades around you and shoves the rest back. It recharges in about a
  second and a half, shown as a ring around the lantern.
- **Waves that escalate** — every wave needs more embers and the shades spawn
  faster and hunt harder. Three lives; a hit knocks the shades back and
  leaves you blinking and safe for two seconds.
- **Instant restarts** — game over shows your final score, your best, and the
  wave you reached; Space starts again at once.

## Controls

| Move | Flare | Pause | Mute |
|---|---|---|---|
| WASD / arrows, or move the mouse | Space or click | P / Esc | M |

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: `game/` is plain static files, and every sound
is synthesized with WebAudio.
