# Airflow Studio 6.0

Airflow Studio explores PC case airflow and fan configurations using a hardware catalogue, 3D views and numerical experiments. The repository includes an offline HTML application, a Windows application, profiles and OpenFOAM-related material.

![Airflow Studio application showing an example configuration](airflow-studio-demo.png)

## Quick start / Hızlı başlangıç

Download the repository and open [pc_airflow_studio.html](pc_airflow_studio.html) locally in a browser. On Windows, [AirflowStudio.exe](AirflowStudio.exe) is needed for hardware queries and live sensor logging.

Depoyu indirip [pc_airflow_studio.html](pc_airflow_studio.html) dosyasını tarayıcıda açın. Windows donanım sorguları ve canlı sensör kaydı için [AirflowStudio.exe](AirflowStudio.exe) gerekir.

In the app, use Profiles → Import to load the [O11D/RTX 4090 example](O11D_RTX4090_Studio6.json). See the [Turkish getting-started and validation guide](Airflow_Studio_6.md) for details.

## Documentation and source

[pcCaseAirflow](pcCaseAirflow/) contains the simulation project, tests and a detailed [README](pcCaseAirflow/README.md). The [engineering validation report](Airflow_Studio_6_Dogrulama.pdf) and [profiles](Airflow_Studio_6_Profiler/) are also included.

## Tests

From the `pcCaseAirflow` directory, run `python -m unittest discover -s tests -v`.

On Windows, 18 tests passed on 2026-12-29 against `pcCaseAirflow` tree `659b41ec`. Passing tests alone does not establish CFD accuracy or complete UI coverage.

## Scope and limitations

Hardware visuals are approximate and do not verify physical fit, manufacturer fan support or temperatures. A modified draft does not start a new OpenFOAM solve. Consult the validation guide for assumptions and convergence limits.

## Contributing

Report bugs or suggest changes in [Issues](https://github.com/nightdevil35/airflow-studio/issues), including the environment, steps to reproduce, expected and actual results. For a pull request, describe the change and how it was tested.

## License

Original project-authored source code is licensed under the [MIT License](LICENSE). Embedded third-party code, assets and dependencies retain their own terms. The HTML includes three.js; OpenFOAM is separate software with its own terms. Third-party provenance and notices have not been fully audited.
