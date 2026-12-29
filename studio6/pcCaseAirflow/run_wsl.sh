#!/bin/bash
set -e
cd "$(dirname "$0")"
if (( EUID == 0 )); then
    normal_user=$(awk -F: '$3 >= 1000 && $3 < 60000 {print $1; exit}' /etc/passwd)
    [[ -n "$normal_user" ]] || { echo 'WSL icinde normal bir kullanici gerekli.' >&2; exit 1; }
    # OpenFOAM paths cannot contain spaces. Never reuse another project's mount.
    target=/mnt/pcCaseAirflow
    mkdir -p "$target"
    if ! mountpoint -q "$target"; then
        mount --bind "$PWD" "$target"
    fi
    [[ "$PWD" -ef "$target" ]] || { echo "$target baska bir projeye bagli." >&2; exit 1; }
    cd "$target"
    exec runuser -u "$normal_user" -- bash ./run_wsl.sh "$@"
fi

for rc in /usr/lib/openfoam/openfoam*/etc/bashrc /opt/openfoam*/etc/bashrc; do
    if [[ -f "$rc" ]]; then
        set +e
        source "$rc"
        set -e
        break
    fi
done
for cmd in python3 pimpleFoam mpirun decomposePar reconstructPar checkMesh createPatch blockMesh snappyHexMesh surfaceToPatch; do
    command -v "$cmd" >/dev/null || { echo "Eksik arac: $cmd" >&2; exit 1; }
done
python3 -c 'import numpy, pandas, matplotlib, pyvista; from numpy import trapezoid'
if [[ ${1:-} == --check ]]; then
    echo 'OpenFOAM, MPI ve Python bagimliliklari bulundu.'
    exit 0
fi
exec bash ./Allrun "${1:-custom_personal}" "${2:-}"
