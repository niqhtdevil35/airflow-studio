# Contributing to Poyraz Flow

[Start with the app](README.md) · [Türkçe başlangıç](docs/guide.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Report a security issue privately](SECURITY.md)

English and Turkish are welcome. Use [Discussions](https://github.com/niqhtdevil35/airflow-studio/discussions) for questions and proposals, [Issues](https://github.com/niqhtdevil35/airflow-studio/issues/new/choose) for reproducible problems. Remove usernames, serial numbers, private file paths and sensor IDs from anything you post. Do not upload someone else's CAD or full hardware logs.

## Poyraz Flow 8.0 RC

Follow the [Portable build and test instructions](studio8/README.md). Edit the [gallery](studio8/gallery/), [profiles](studio8/profiles/) or [editor](studio8/pcCaseAirflow/studio/) in the 8.0 tree. Its files take precedence over the shared 6.0 sources during assembly. Review the offline HTML with the [illustrated guide](docs/guide.md). The commands below cover the shared 6.0 baseline.

### Add a guided build

For release candidates, attach the smallest failing V8 profile and a valid counterexample. Include the branch, RPM, units, solver, grid, seed and device class. For a camera issue add the viewport, DPR and graphics level. Check the [mount constraints](docs/rc8/mechanical.md) and [solver study](docs/rc8/foam.md) before revising model assumptions. Keep raw hardware logs private. Report failed checks in the PR using the [RC8 acceptance log](docs/rc8/acceptance.jsonl) as an example.

1. Start with an existing case in the editor. Use public catalogue parts, check the mounting warnings and set a fixed rear exhaust speed from 600 to 1,500 RPM in steps of 50. The fan must support the whole range. Export V8 JSON, remove private data and verify `parts` is empty.
2. Add `studio8/profiles/<id>.json`, a row in [models.json](studio8/gallery/models.json) and a matching transparent `<id>.webp` in the gallery. Use `front` or `side` with bottom intake for the current diagrams. Include a source and any uncertainties in the PR. [How to refresh renders](studio8/README.md#refresh-gallery-images).
3. Build again. [prepare.mjs](studio8/gallery/prepare.mjs) verifies component labels, solves each profile, checks guided layouts and samples the fan range. Compare the displayed estimates with the 3D editor at 950 RPM. Update profile counts, the picker layout, docs and screenshots together.
4. Include an anonymized example or a clear reproduction. A model name alone does not establish supported fan positions, airflow, dimensions or thermal performance.

## Start small

- **Hardware testing:** use the [English and Turkish measurement worksheet](docs/measurement.md). Share anonymized readings, including repeats that disagree. [Review existing numerical results](docs/results.md) before comparing to a simulation.
- **No development environment:** follow the Turkish or English instructions using a fresh browser profile. Report the exact step, label or screenshot that was unclear.
- **JavaScript:** use [the fan comparison](examples/rear-fan.mjs) to test a hypothesis. Add a regression test to the relevant `*.test.js` file. The package lists test files explicitly.
- **Numerical methods:** use [the mesh study](examples/mesh_study.py) as a baseline. Report changed inputs, quantities, units and failed runs too. Distinguish a new flow solve, a replay, an estimate and a physical sensor reading.

## Set up a clean checkout

Use Git, Node.js 24 with npm and Python 3.12. The tests and thermal replays run without the Windows executable, GPU or OpenFOAM. On systems where Python is called `python3`, use that for virtual environment creation.

```sh
git clone https://github.com/niqhtdevil35/airflow-studio.git
cd airflow-studio
python -m venv .venv
```

Activate with `source .venv/bin/activate` on Linux or macOS, or `.\.venv\Scripts\Activate.ps1` in PowerShell. Run the following from the repository root:

```sh
python studio6/pcCaseAirflow/release_check.py
python -m pip install -r examples/requirements.txt
npm ci --prefix studio6/pcCaseAirflow/studio
npm test --prefix studio6/pcCaseAirflow/studio
python -B -X utf8 -m unittest discover -s studio6/pcCaseAirflow/tests -v
node examples/rear-fan.mjs
python examples/mesh_study.py --check
python examples/replay_all.py
python examples/check_docs.py
```

The integrity check compares the unchanged Studio 6.0 delivery against its SHA-256 list, checks profile coverage and compares both HTML files with the executable payload. A changed source file covered by that list will cause a mismatch. Record the baseline before editing. Do not run `--write` to silence a mismatch.

## Build and review

Use a disposable checkout for `npm run build --prefix studio6/pcCaseAirflow/studio`: it regenerates `catalog.json` and both HTML files. Keep `studio6/pcCaseAirflow/validation` in the checkout because the interface embeds reference results. On Windows, `npm run desktop --prefix studio6/pcCaseAirflow/studio` also replaces the executable and requires PowerShell 7 and the .NET Framework compiler. Keep generated assets out of routine PRs. `npm run catalog` refreshes data from the network and is unnecessary for normal development.

For UI changes, import the [O11D profile](studio6/O11D_RTX4090_Studio6.json), change one fan, undo, export and reload. Record the browser, window size, scaling and before/after state. For archive changes, preserve the original inputs and run a comparison in a fresh directory. Review any figure regenerated with `python examples/mesh_study.py --write` alongside the data.

## Pull requests

1. Work on a focused branch in your fork. Link the issue when available. Show the prior behavior and a test or example that reproduces it.
2. Include commands, results and anything you could not test. Explain the effect on saved profiles, release files and reference inputs.
3. Document the origin and redistribution terms of new material. Review [license scope](NOTICE.md) before adding dependencies, datasets or models.
4. Check the [Windows and Linux jobs](.github/workflows/checks.yml). A passing replay confirms reproducibility under the saved assumptions; physical accuracy needs independent measurements.
