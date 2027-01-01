# Changelog

## 8.0.0-rc.9 · Fan mounting surfaces (prerelease, 2026-12-31)

- Fan frames now sit on shared panels in the simplified 3D cases. Remove the center intake in the O11D example to see the continuous tray. Fan positions, saved layouts and solver inputs are unchanged.
- Refreshed the gallery and [illustrated guide](docs/guide.md). The gallery now reads both group names in the selected language and links directly to the release checksums.
- Added ten geometry regression tests and checks for stale capture versions, video sizes and SHA-256 digests. See the [release notes and limits](docs/rc9/release-notes.md).

## 8.0.0-rc.8 · Hardware Lab (prerelease, 2026-12-31)

- Eight [showcase builds](docs/builds.md) with offline product renders, bilingual notes and regenerated fan-network samples. Flagship Gaming opens on first use. Existing drafts, reference URLs and archived catalog IDs remain available.
- [GPU workshop](docs/hardware/README.md): bracket selection, kit stops, experimental tilt, per-fan glass gaps, obstruction and riser diagnostics. The detailed solvers reject unsupported bracket geometry. Physical clearances and thermal response remain unverified.
- [Evidence register](docs/hardware/sources.md), local search, opt-in OpenCode tools and offline regression tests. Historical benchmark reports omit device identifiers.

- Start with Flagship Gaming, Popular Desktop or a vertical GPU. Follow the [illustrated guide](docs/guide.md) to compare the rear fan at two speeds.

### Added

- Compare two layouts at one depth with a shared scale, a swipe control and a signed B − A map. Export the [annotated comparison](docs/rc8/both.webp) without changing the saved profile.
- Inspect a [fan operating point](docs/rc8/fans.md), a heat budget and an [A1/B/A2 worksheet](docs/rc8/validation.md). The included example is synthetic.

### Changed

- The editor opens on the product view. Fold the panels, choose a camera or switch to mounting guides. [Four comparisons](docs/rc8/gallery.md) show the framing and lighting changes.
- The [gallery](studio8/gallery/) links to comparison tools and uses the Portable version to select its downloads.

### Fixed

- The riser keeps its thickness at both detail levels. Contact checks now include the rail, arm and rear plate. Physical fit remains unverified.

- Distinguish projected port overlap from physical contact. Reject incomplete box exports, preserve signed pressure under reverse flow and check the rear disk against its original seat.
- Keep inlet seeds out of the hub. Close blocked paths, preserve A/B order when switching views and align standard PNG layers at different drawing resolutions.
- Preserve both layouts through Undo and Redo, and keep local parts available while those layouts need them. Mount stays accessible in the enlarged scene. On narrow screens, the selected fan has priority when diameter labels overlap.

### Performance

- Four graphics budgets are independent of solver resolution. [Preview measurements](docs/rc8/performance.md) show faster scene creation and slower page startup on the test PC.

### Validation

- The [new OpenFOAM study](docs/rc8/foam.md) reproduces the channel and tests three O11D grids. The middle grid fails convergence. The GPU block changes by 1.58 °C from middle to fine.

### Known limitations

- APNX rail travel, simultaneous fan fit and sensor accuracy remain unverified. The field preview has no physical velocity calibration. [Acceptance record](docs/rc8/progress.md).

### Migration

- Keep a V8 JSON backup, extract RC8 separately and import a copy. Review mounting warnings before export. To roll back, open the original backup in RC2. [Release notes](docs/rc8/release-notes.md).
