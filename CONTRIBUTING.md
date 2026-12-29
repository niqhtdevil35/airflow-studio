# Contributing to Airflow Studio

[Start with the app](README.md) · [Türkçe başlangıç](docs/TR.md) · [Experiment guide](docs/lab.md)

English and Turkish are welcome. Use [Discussions](https://github.com/niqhtdevil35/airflow-studio/discussions) for questions and proposals, [Issues](https://github.com/niqhtdevil35/airflow-studio/issues/new/choose) for reproducible problems. Remove usernames, serial numbers, private file paths and sensor IDs from anything you post. Do not upload someone else's CAD or full hardware logs.

## Studio 8.0 RC

Follow the [Portable build and test instructions](studio8/README.md). Keep changes to the candidate under `studio8/pcCaseAirflow`. Its files take precedence over the shared 6.0 sources during assembly. Review the offline HTML with the [illustrated guide](docs/guide.md). The commands below cover the shared 6.0 baseline.

## Start small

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
