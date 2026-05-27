# Architecture

## System Overview

PitWall is a real-time pit strategy overlay for iRacing. It reads live telemetry data, calculates fuel/pit/pace strategy, and displays actionable insights on a transparent overlay.

## Data Flow
iRacing (shared memory)
↓
irsdk_reader.exe (C# Win32 API)
↓
main.js (Electron process, 500ms polling)
↓
Strategy math (fuel, pit window, pace target)
↓
IPC to renderer
↓
index.html (React UI, transparent overlay)

## Technology Choices

**Electron** — Always-on-top transparent overlay that sits above the sim without blocking input or causing focus issues. Only option that works in competitive racing.

**C# native exe** — iRacing's shared memory is protected at the OS level. JavaScript can't access it directly. C# using Win32 `OpenFileMapping()` API bypasses .NET's security checks and reads the memory segment.

**IPC communication** — Electron's inter-process communication sandboxes the renderer, preventing malicious code injection if we ever load untrusted content.

## Key Data Points

From iRacing telemetry we extract:
- `FuelLevel` — current fuel in tank (liters)
- `FuelUsePerHour` — rolling burn rate
- `LapLastLapTime` — most recent completed lap
- `SessionTimeRemain` — race time left (seconds)
- `CarIdxPosition[]` — all competitors' positions
- `CarIdxLapDistPct[]` — lap progress (0-1 per competitor)

## Strategy Calculations

**Fuel surplus:** `(fuelLevel ÷ fuelPerLap) - lapsRemaining`

**Optimal pit lap:** `currentLap + floor(fuelLapsRemaining × 0.85)`

**Pace target:** `avgLapTime - ((gapAhead + pitLossTime) ÷ lapsAfterPit)`

## Known Limitations

- `FuelUsePerHour` is 0 until first lap completes — overlay shows 0 fuel/lap initially
- Gap calculations assume constant pace — doesn't account for tire degradation
- Pit loss time hardcoded at 22s (v2 will make this per-track)
- SessionTimeRemain can be invalid in practice sessions (shows as negative)