#!/usr/bin/env bash
set -euo pipefail
root="$HOME/airflow-studio-foam1912/usr"
if ! command -v checkMesh >/dev/null && [[ -x "$root/bin/checkMesh" ]]; then
    export WM_PROJECT_DIR="$root/share/openfoam"
    export PATH="$root/bin:$PATH"
    export LD_LIBRARY_PATH="$root/lib:$root/lib/x86_64-linux-gnu:${LD_LIBRARY_PATH:-}"
fi
exec python3 "$(dirname "$0")/rotor_foam.py" "$@" --run
