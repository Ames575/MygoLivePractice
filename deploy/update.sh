#!/usr/bin/env bash
set -Eeuo pipefail

root=${MYGO_LIVE_ROOT:-/opt/mygo-live}
account=${MYGO_LIVE_USER:-mygo-live}
python=${MYGO_LIVE_PYTHON:-/usr/bin/python3}
service=${MYGO_LIVE_SERVICE:-mygo-live.service}
live_port=${MYGO_LIVE_PORT:-18743}
stage_port=${MYGO_LIVE_STAGE_PORT:-18744}
upstream=Ames575/MygoLivePractice

die() {
    printf 'mygo-live: %s\n' "$*" >&2
    exit 1
}

[[ "$root" == /* ]] || die 'MYGO_LIVE_ROOT must be an absolute directory other than /'
root=$(realpath -m -- "$root")
[[ "$root" != / ]] || die 'MYGO_LIVE_ROOT must be an absolute directory other than /'
[[ "$live_port" =~ ^[0-9]{1,5}$ && "$stage_port" =~ ^[0-9]{1,5}$ ]] || die 'Invalid listener port'
(( 10#$live_port > 0 && 10#$live_port <= 65535 && 10#$stage_port > 0 && 10#$stage_port <= 65535 && 10#$live_port != 10#$stage_port )) || die 'Use different valid live and staging ports'
(( EUID == 0 )) || die 'Run as root to activate the release and restart its systemd unit'
id "$account" >/dev/null || die 'The service account does not exist'
(( $(id -u "$account") != 0 )) || die 'The service account must be unprivileged'
group=$(id -gn "$account")

releases="$root/releases"
current="$root/current"
skipped="$root/unsupported-main"
install -d -m 0755 "$root" "$releases"
exec 9>"$root/update.lock"
flock -n 9 || exit 0

if [[ -e "$current" && ! -L "$current" ]]; then
    die 'The current release path is not a symbolic link'
fi
previous=
if [[ -L "$current" ]]; then
    previous=$(readlink -f -- "$current" 2>/dev/null || true)
    [[ "$previous" == "$releases/"* && -d "$previous" ]] || die 'The current release link does not resolve to a release directory'
fi

as_app=(runuser --user "$account" -- env -i PATH=/usr/bin:/bin HOME="$root" PYTHONDONTWRITEBYTECODE=1)
fetch=(curl --disable --fail --silent --show-error --connect-timeout 8 --retry 2 --retry-delay 1)
candidate=
incomplete=
switch_tmp=
rollback=0

wait_for_health() {
    local port=$1 pid=${2:-} reply attempt
    for ((attempt = 0; attempt < 15; attempt++)); do
        if [[ -n "$pid" ]] && ! kill -0 "$pid" 2>/dev/null; then
            return 1
        fi
        if reply=$(curl --disable --noproxy '*' --fail --silent --max-time 1 "http://127.0.0.1:$port/healthz") && [[ "$reply" == ok ]]; then
            return 0
        fi
        sleep 1
    done
    return 1
}

switch_release() {
    switch_tmp=$(mktemp -d "$root/.switch.XXXXXX") || return 1
    ln -s -- "$1" "$switch_tmp/current" || return 1
    mv -Tf -- "$switch_tmp/current" "$current" || return 1
    rmdir -- "$switch_tmp"
    switch_tmp=
}

stop_candidate() {
    if [[ -n "$candidate" ]]; then
        kill "$candidate" 2>/dev/null || true
        wait "$candidate" 2>/dev/null || true
        candidate=
    fi
}

prune_old_releases() {
    local path
    for path in "$releases"/*; do
        [[ "${path##*/}" =~ ^[0-9a-f]{40}$ ]] || continue
        [[ "$path" != "$release" && "$path" != "$previous" && -d "$path" && ! -L "$path" ]] || continue
        [[ -f "$path/.ready" && -O "$path/.ready" && ! -L "$path/.ready" ]] || continue
        rm -rf --one-file-system -- "$path" || printf 'mygo-live: could not prune %s\n' "${path##*/}" >&2
    done
}

cleanup() {
    local status=$?
    trap - EXIT
    set +e
    stop_candidate
    if [[ -n "$switch_tmp" ]]; then
        rm -rf -- "$switch_tmp"
        switch_tmp=
    fi
    if (( rollback )); then
        if [[ -n "$previous" ]]; then
            printf 'mygo-live: restoring %s\n' "${previous##*/}" >&2
            if ! switch_release "$previous" || ! systemctl restart "$service" || ! wait_for_health "$live_port"; then
                printf 'mygo-live: rollback health check failed\n' >&2
            fi
        else
            systemctl stop "$service"
            rm -f -- "$current"
        fi
    fi
    if [[ -n "$switch_tmp" ]]; then
        rm -rf -- "$switch_tmp"
    fi
    if [[ -n "$incomplete" ]]; then
        rm -rf -- "$incomplete"
    fi
    exit "$status"
}

trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

revision=$(
    "${fetch[@]}" --max-time 20 -H 'Accept: application/vnd.github+json' "https://api.github.com/repos/$upstream/commits/main" |
        "$python" -I -c 'import json, sys; print(json.load(sys.stdin)["sha"])'
)
[[ "$revision" =~ ^[0-9a-f]{40}$ ]] || die 'GitHub returned an invalid commit SHA'
release="$releases/$revision"
if [[ "$previous" == "$release" ]] || [[ -f "$skipped" && "$(< "$skipped")" == "$revision" ]]; then
    exit 0
fi

if [[ ! -d "$release" || -L "$release" || ! -f "$release/.ready" || ! -O "$release/.ready" || -L "$release/.ready" ||
      "$(< "$release/.ready")" != "$revision" || ! -f "$release/server/app.py" || ! -f "$release/requirements.txt" ||
      ! -x "$release/.venv/bin/python" ]]; then
    incomplete="$release"
    rm -rf -- "$incomplete"
    install -d -m 0755 -o "$account" "$release"
    curl --disable --fail --silent --show-error --connect-timeout 8 --max-time 240 "https://codeload.github.com/$upstream/tar.gz/$revision" |
        "${as_app[@]}" tar --extract --gzip --file=- --strip-components=1 --no-same-owner --no-same-permissions --directory="$release"

    if [[ ! -f "$release/server/app.py" || ! -f "$release/requirements.txt" ]]; then
        printf '%s\n' "$revision" >"$skipped"
        printf 'mygo-live: upstream main %s has no deployable server, keeping current release\n' "$revision"
        exit 0
    fi

    (
        cd "$release"
        "${as_app[@]}" "$python" -m venv .venv
        "${as_app[@]}" .venv/bin/python -m pip install --disable-pip-version-check --no-cache-dir -r requirements.txt
        "${as_app[@]}" .venv/bin/python -m unittest discover -s tests -v
    )
fi

if ( : <"/dev/tcp/127.0.0.1/$stage_port" ) 2>/dev/null; then
    die 'The staging port is already in use'
fi
(
    cd "$release"
    exec "${as_app[@]}" .venv/bin/python -m server.app --host 127.0.0.1 --port "$stage_port"
) &
candidate=$!
wait_for_health "$stage_port" "$candidate" || die 'The staged server failed its health check'
stop_candidate

if [[ -n "$incomplete" ]]; then
    chown -hR "root:$group" -- "$release"
    chmod -R u=rwX,g=rX,o= -- "$release"
    rm -f -- "$release/.ready"
    printf '%s\n' "$revision" >"$release/.ready"
    incomplete=
fi

rollback=1
switch_release "$release"
systemctl restart "$service"
wait_for_health "$live_port" && systemctl is-active --quiet "$service" || die 'The activated server failed its health check'
rollback=0
if [[ "$(readlink -f -- "$current")" == "$release" ]]; then
    prune_old_releases
fi
printf 'mygo-live: deployed upstream main %s\n' "$revision"
