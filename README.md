# MIST Snake

Snake with wrap-around movement (no boundaries), user-chosen time limit, and entry-door ID validation.

## Run

1. `cd "/Users/VIP/Documents/New project"`
2. `python3 -m http.server 5173`
3. Open `http://localhost:5173`

## Key behavior

- Entry door requires User ID before starting.
- Allowed ID range: `202328001` to `202528050` (inclusive).
- Valid ID appears at the bottom-right corner of the board.
- No wall boundaries: snake wraps to the opposite side.
- Round limit is timer-only, set by user in `Time limit (seconds)`.
- Food labels are sequential: `NE9`, `NE10`, `NE11`, ...
- Weapon strip at top: `Ct • Mid • Term final • Lab Test • Lab Mid`.

## Controls

- Move: Arrow keys or WASD.
- Pause/Resume: `Space` or Pause button.
- Restart: `R`, Restart button, or Play Again.
- Touch: Up / Left / Down / Right buttons.

## Manual checks

- Invalid ID blocks start and shows validation message.
- Valid ID starts game and appears at bottom-right.
- Time limit updates when changed.
- Snake crossing an edge appears on opposite edge.
- Round ends when timer reaches `0s`.
