# License scope and attribution

Scope: This license applies only to original project-authored source code. Third-party code, components, assets and dependencies remain subject to their own terms.

The project license is [MIT](LICENSE). The scope above is unchanged from the original project notice. A bundle can contain material from several sources. Check the exact inputs before publishing a modified build or a dataset.

Poyraz Flow is the new name of Airflow Studio. Its Portable gallery uses the application's own simplified renders. The gallery images are cropped, with contrast and saturation adjusted. Brand and model names identify example components; no manufacturer affiliation, endorsement or verified fit is implied. Vendor STEP surfaces and external fan test tables are omitted from the two Portable HTML files and Windows companion. The source archive includes older inputs. Each HTML file embeds dependency and data notices.

| Material | Source and terms | What to keep or verify |
|---|---|---|
| Hardware records | Doc Oliver, [PC Part Dataset](https://github.com/docyx/pc-part-dataset), [MIT notice](studio6/pcCaseAirflow/studio/Database/LICENSE.txt) | Keep the copyright and permission notice. Studio filters and normalizes records. |
| Card and case dimensions | Marcos Ponce, [GPU Dimensions](https://marcosponce.com/sff-gpu-dimensions-database/) and [SFF Case Dimensions](https://marcosponce.com/data/sff-case-dimensions/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Attribute the sources and describe selected fields, unit conversions and axis changes. |
| Browser dependencies | [Three.js](https://github.com/mrdoob/three.js) (MIT), [Lucide](https://github.com/lucide-icons/lucide) (ISC and inherited MIT notices), [Inter](https://github.com/rsms/inter) (SIL OFL 1.1) | See [locked versions](studio6/pcCaseAirflow/studio/package-lock.json) and [bundle assembly](studio6/pcCaseAirflow/studio/build.mjs). Retain the notices for the versions you ship. |
| Case geometry | LIAN LI STEP-derived surfaces; [model-by-model sources](studio6/pcCaseAirflow/studio/Database/README.md) and [geometry audit](studio6/pcCaseAirflow/validation/CAD6.md) | Redistribution permission for these CAD derivatives remains **unverified**. The dataset licenses do not cover the models. This also affects bundles containing them. |
| Fan curves and comparison data | [ARCTIC](https://support.arctic.de/) and [Cybenetics](https://www.cybenetics.com/evaluations/fans/83/) | Check source-specific conditions before republishing data. A product page is evidence of a specification, not permission to copy media. |
| External solver | [OpenFOAM](https://www.openfoam.com/), separate distribution | Follow upstream terms for the solver and any derived components. The archive replay uses Python, NumPy and SciPy. |

Permission for every legacy file has not been established. For corrections, include the file path, source, applicable terms and proposed attribution in a [documentation issue](https://github.com/niqhtdevil35/airflow-studio/issues/new). Do not upload additional third-party assets without explicit redistribution rights.
