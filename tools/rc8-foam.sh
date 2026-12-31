#!/usr/bin/env bash
# Serial OpenFOAM experiment. Run from the checkout with a fresh output path.
set -euo pipefail
umask 077
[[ $# == 2 && $1 =~ ^(channel|study|control)$ ]] || {
    echo 'usage: bash tools/rc8-foam.sh channel|study|control NEW_OUTPUT' >&2; exit 2;
}
[[ $EUID != 0 ]] || { echo 'Run as an unprivileged user.' >&2; exit 2; }
root=$(cd "$(dirname "$0")/.." && pwd)
mkdir -- "$2"
out=$(cd "$2" && pwd)
work=$(mktemp -d "$(realpath "${TMPDIR:-/tmp}")/foam1912.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
export HOME=$work TMPDIR=$work OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
export PYTHONDONTWRITEBYTECODE=1 LC_ALL=C.UTF-8
unset PYTHONPATH

# Optional private Noble package index. No system sources, update hooks, installs
# or package scripts. Only the serial solver's runtime libraries are required.
if [[ ${FOAM1912_ROOT:-} == noble ]]; then
    [[ $(dpkg --print-architecture) == amd64 ]] || exit 2
    cd "$work"
    mkdir -p lists/partial cache/archives/partial empty logs
    export APT_CONFIG=$work/apt.conf
    cat > "$APT_CONFIG" <<EOF
Dir::Etc::parts "$work/empty";
Dir::Etc::main "/dev/null";
Dir::Etc::sourcelist "$work/noble.list";
Dir::Etc::sourceparts "$work/empty";
Dir::State "$work";
Dir::State::status "/var/lib/dpkg/status";
Dir::Cache "$work/cache";
Dir::Log "$work/logs";
Acquire::Languages "none";
Acquire::Retries "1";
Acquire::https::Timeout "20";
EOF
    echo 'deb [signed-by=/usr/share/keyrings/ubuntu-archive-keyring.gpg] https://archive.ubuntu.com/ubuntu noble main universe' > noble.list
    timeout 45 apt-get --error-on=any update > "$out/apt.log" 2>&1
    timeout 90 apt-get download openfoam=1912.200626-2build3 libopenfoam=1912.200626-2build3 \
        {libopenmpi3t64,libptscotch-7.0,libscotch-7.0,libfftw3-double3,libhwloc15,libevent-core-2.1-7t64,libevent-pthreads-2.1-7t64,libpmix2t64}/noble >> "$out/apt.log" 2>&1
    sha256sum *.deb > "$out/packages.sha256"
    for pkg in *.deb; do dpkg-deb -x "$pkg" "$work"; done
    FOAM1912_ROOT=$work/usr
    unset APT_CONFIG
fi
if [[ -n ${FOAM1912_ROOT:-} ]]; then
    export WM_PROJECT_DIR=$FOAM1912_ROOT/share/openfoam
    export LD_LIBRARY_PATH=$FOAM1912_ROOT/lib:$FOAM1912_ROOT/lib/x86_64-linux-gnu
    export PATH=$FOAM1912_ROOT/bin:$PATH
fi
for tool in checkMesh simpleFoam blockMesh; do
    timeout 5 "$tool" -help > "$out/$tool.version"
    grep -q 'Using:.*(1912)' "$out/$tool.version"
    grep -q 'patch=200626' "$out/$tool.version"
done
cd "$root"
sha256sum studio8/pcCaseAirflow/case{6,8}.py studio6/pcCaseAirflow/{rotor_foam.py,validation/case6.json} > "$out/source.sha256"
ulimit -v 3145728
ulimit -c 0
run() {
    echo "Starting $1"
    /usr/bin/time -f '%e %M' -o "$out/$1.time" timeout -k 5 "$2" \
        python3 -B tools/rc8-foam.py solve "$out/$1" > "$out/$1.log" 2>&1 || {
        echo "$1 failed or timed out. See local $1.log" >&2; return 1;
    }
    echo "Finished $1"
}
case $1 in
    channel) run channel 60;;
    study) run channel 60; for n in 26 38 48; do run "graded$n" 540; done;;
    control) run pressure38 360; run bounded38 360;;
esac
