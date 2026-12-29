# Contributing to Airflow Studio

Thanks for helping improve the project. Bug reports, documentation improvements and focused pull requests are welcome.

## Before starting

Read the [README](README.md) for the quick start, tests and limitations, and check existing issues. For a substantial change, consider opening an issue to discuss the problem and approach first.

## Reporting a problem

Open an issue with the commit or version, affected component, operating system and browser or Python version where relevant. Include reproduction steps, a minimal example or profile if safe to share, expected and actual results, and relevant errors or screenshots.

Issues are public. Remove credentials, personal information and other private data from logs, profiles and screenshots before sharing them. For a feature suggestion, describe the problem and intended workflow.

## Pull requests

Use a focused branch and link the related issue, if there is one. Explain what changed and why. Include test commands, environment and results, or say what could not be tested. For interface changes, include a screenshot when useful.

For simulation or numerical changes, document the inputs, assumptions and comparison used so others can reproduce the result. Passing tests alone does not establish CFD accuracy.

For third-party code, models or other assets, identify their source, version and license, retain required notices and include only material you have the right to distribute. See [LICENSE](LICENSE) for the scope of the project license.

## Running tests

From the `pcCaseAirflow` directory, run `python -m unittest discover -s tests -v`. These tests do not cover the entire interface or prove physical accuracy. For browser changes, describe the manual steps and browser used; the README includes an example profile to import.
