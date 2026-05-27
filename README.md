# PitWall

Real-time pit strategy overlay for iRacing.

## The Problem

iRacing has detailed telemetry but no built-in race strategy tool. You're racing, closing on a competitor, and need to know: *Do I have enough fuel? When should I pit? How hard do I need to push post-pit to come out ahead?*

Right now, you calculate this in your head or miss the window. PitWall answers in real-time.

## What It Does

Displays a transparent overlay with three live panels:

**FUEL** — Laps of fuel remaining, per-lap burn rate, surplus/deficit, and how much to lift if needed

**PIT WINDOW** — Optimal pit lap based on fuel, your gap to the car ahead, and pit loss time

**PACE** — The exact lap time you need post-pit to undercut your competitor, and how many laps it'll take to close the gap at current pace

All calculated in real-time as you drive. Updates every 500ms from live iRacing telemetry.

## Get Started

1. Clone this repo
2. `npm install`
3. `npm start`
4. Overlay launches top-right of your screen
5. Join an iRacing session — status flips from DEMO to LIVE

## Architecture

Data flows: iRacing shared memory → C# telemetry reader → Electron → real-time UI overlay

See `docs/ARCHITECTURE.md` for the full technical breakdown.

## Roadmap

**v1** (current)
- Fuel management
- Pit window optimization
- Pace targets
- Local overlay

**v2**
- Gain metric (closing rate validation)
- New tire delta (fresh rubber pace boost)
- Backmarker traffic projection
- Track-specific pit loss calibration

**v3**
- Cloud sync for race history
- Multi-session analytics dashboard
- Paid tier for analytics and advanced features

## Why Open Source?

The racing community values transparency. You should be able to audit the strategy math yourself. See `docs/DECISIONS.md` for the full product rationale.

## Known Limitations

- Fuel-per-lap shows 0 until first lap completes (iRacing limitation)
- Gap math assumes steady pace (tire deg not modeled)
- Pit loss time is currently hardcoded at 22s (v2 will make this per-track)

## Contributing

Issues, PRs, and feedback welcome. Please:
1. Open an issue first to discuss the change
2. Reference the roadmap — does this fit v1, v2, or v3?
3. Include your use case (what race were you running?)

## License

MIT. Use, modify, fork, sell products using this code. Just include the license.

---

Built by Dylan for sim racers who want better strategy calls.