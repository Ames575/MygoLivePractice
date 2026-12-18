#!/usr/bin/env bash
set -Eeuo pipefail

root=${MYGO_LIVE_ROOT:-/opt/mygo-live}
account=${MYGO_LIVE_USER:-mygo-live}
python=${MYGO_LIVE_PYTHON:-/usr/bin/python3}
service=${MYGO_LIVE_SERVICE:-mygo-live.service}
live_port=${MYGO_LIVE_PORT:-18743}
stage_port=${MYGO_LIVE_STAGE_PORT:-18744}
dashboard_url=${MYGO_LIVE_DASHBOARD_CHECK_URL:-}
dashboard_connect_to=${MYGO_LIVE_DASHBOARD_CONNECT_TO:-}
request_file=${MYGO_LIVE_DEPLOY_REQUEST_FILE:-}
wss_route=${MYGO_LIVE_WSS_ROUTE:-inherit}
health_seconds=${MYGO_LIVE_HEALTH_TIMEOUT:-45}
upstream=Ames575/MygoLivePractice

die() {
    printf 'mygo-live: %s\n' "$*" >&2
    exit 1
}

[[ "$root" == /* ]] || die 'MYGO_LIVE_ROOT must be an absolute directory other than /'
root=$(realpath -m -- "$root")
[[ "$root" != / ]] || die 'MYGO_LIVE_ROOT must be an absolute directory other than /'
[[ "$health_seconds" =~ ^[1-9][0-9]{0,2}$ ]] && (( health_seconds <= 180 )) ||
    die 'MYGO_LIVE_HEALTH_TIMEOUT must be between 1 and 180 seconds'
[[ "$wss_route" == inherit || "$wss_route" == same-origin || "$wss_route" == wss://* ]] ||
    die 'MYGO_LIVE_WSS_ROUTE must be inherit, same-origin or a WSS URL'
if [[ -z "${MYGO_MAYOIUTA_DIR:-}" && -n "${MYGO_TANEBI_DIR:-}${MYGO_LIVE_MAYOIUTA_VERSION:-}${MYGO_LIVE_TANEBI_VERSION:-}" ]]; then
    die 'Concert preflight needs MYGO_MAYOIUTA_DIR'
fi
[[ "$live_port" =~ ^[0-9]{1,5}$ && "$stage_port" =~ ^[0-9]{1,5}$ ]] || die 'Invalid listener port'
(( 10#$live_port > 0 && 10#$live_port <= 65535 && 10#$stage_port > 0 && 10#$stage_port <= 65535 && 10#$live_port != 10#$stage_port )) || die 'Use different valid live and staging ports'
(( EUID == 0 )) || die 'Run as root to activate the release and restart its systemd unit'
id "$account" >/dev/null || die 'The service account does not exist'
account_uid=$(id -u "$account")
(( account_uid != 0 )) || die 'The service account must be unprivileged'
[[ -z "$request_file" || "$request_file" == /var/lib/mygo-live/deployment.request ]] ||
    die 'Invalid deployment request path'
group=$(id -gn "$account")

if [[ -n "$dashboard_url" ]]; then
    dashboard_url=${dashboard_url%/}
    "$python" -I - "$dashboard_url" <<'PY' || die 'Invalid dashboard check URL: use an HTTPS origin'
import sys
from urllib.parse import urlsplit

value = sys.argv[1]
url = urlsplit(value)
assert url.scheme == "https" and url.hostname and url.username is None and url.password is None
assert not url.path and "?" not in value and "#" not in value and not any(c.isspace() for c in value)
assert url.port is None or 0 < url.port <= 65535
PY
fi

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
github=(curl --disable --fail --silent --show-error --connect-timeout 8 --max-time 20 -H 'Accept: application/vnd.github+json')
candidate=
incomplete=
switch_tmp=
rollback=0

preserve_direct_wss() {
    [[ -n "$previous" || "$wss_route" != inherit ]] || return 0
    "$python" -I - "${previous:+$previous/index.html}" "$release/index.html" "$wss_route" <<'PY'
import os
import re
import sys
import tempfile
from html import escape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit


class DirectWssMeta(HTMLParser):
    def __init__(self):
        super().__init__()
        self.entries = []

    def handle_starttag(self, tag, attrs):
        if tag != "meta":
            return
        names = [value for name, value in attrs if name == "name"]
        if "mygo-direct-wss" not in names:
            return
        values = [value for name, value in attrs if name == "content"]
        if len(names) != 1 or len(values) != 1 or values[0] is None:
            raise SystemExit("mygo-live: invalid direct WSS meta tag")
        self.entries.append((self.get_starttag_text(), values[0]))


def read_meta(document):
    parser = DirectWssMeta()
    parser.feed(document)
    parser.close()
    if len(parser.entries) > 1:
        raise SystemExit("mygo-live: duplicate direct WSS meta tags")
    return parser.entries[0] if parser.entries else (None, "")


def check_wss(value):
    try:
        url = urlsplit(value)
        if (url.scheme == "wss" and url.hostname and url.username is None and url.password is None
                and "#" not in value and "\\" not in value and not any(ord(c) < 33 for c in value)
                and (url.port is None or 0 < url.port <= 65535)):
            return
    except ValueError:
        pass
    raise SystemExit("mygo-live: invalid direct WSS address")


previous, candidate, route = sys.argv[1:]
candidate = Path(candidate)
if candidate.is_symlink() or not candidate.is_file():
    raise SystemExit("mygo-live: expected regular release index files")
document = candidate.read_text(encoding="utf-8")
tag, upstream_url = read_meta(document)
if route == "inherit":
    previous = Path(previous)
    if previous.is_symlink() or not previous.is_file():
        raise SystemExit("mygo-live: expected a regular previous index")
    _, deployed_url = read_meta(previous.read_text(encoding="utf-8"))
    if upstream_url.strip():
        check_wss(upstream_url)
        sys.exit(0)
    if not deployed_url.strip():
        sys.exit(0)
else:
    deployed_url = "" if route == "same-origin" else route
if deployed_url:
    check_wss(deployed_url)
if upstream_url == deployed_url:
    sys.exit(0)
if tag is None or document.count(tag) != 1:
    raise SystemExit("mygo-live: candidate cannot inherit configured direct WSS")

# Match entire attributes so quoted content in another attribute is skipped.
attributes = r"""\s+([^\s"'/=<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?"""
for match in re.finditer(attributes, tag):
    if match.group(1).lower() == "content":
        start, end = match.span(2 if match.group(2) is not None else 3)
        if start >= 0:
            break
else:
    raise SystemExit("mygo-live: candidate direct WSS content must be quoted")
replacement = tag[:start] + escape(deployed_url, quote=True) + tag[end:]
index_info = candidate.stat()
with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=candidate.parent, delete=False) as updated:
    temp_path = Path(updated.name)
    try:
        updated.write(document.replace(tag, replacement, 1))
        updated.flush()
        os.fchown(updated.fileno(), index_info.st_uid, index_info.st_gid)
        os.fchmod(updated.fileno(), index_info.st_mode & 0o777)
        os.replace(temp_path, candidate)
    finally:
        temp_path.unlink(missing_ok=True)
PY
}

check_dashboard() {
    [[ -n "$dashboard_url" ]] || return 0
    local endpoint code
    local probe=(curl --disable --noproxy '*' --silent --show-error --max-time 3)
    if [[ -n "$dashboard_connect_to" ]]; then
        probe+=(--connect-to "$dashboard_connect_to")
    fi
    "${probe[@]}" --fail "$dashboard_url/api/session" |
        "$python" -I -c '
import json
import sys

status = json.load(sys.stdin)
assert status.get("enabled") is True and status.get("authenticated") is False
' || return 1
    for endpoint in status metrics; do
        code=$("${probe[@]}" --output /dev/null --write-out '%{http_code}' "$dashboard_url/api/$endpoint") || return 1
        [[ "$code" == 401 ]] || return 1
    done
}

wait_for_health() {
    local port=$1 pid=${2:-} reply deadline=$((SECONDS + health_seconds))
    while (( SECONDS < deadline )); do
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

defer_while_busy() {
    # Check once before preparing a heavy candidate and again after rechecking
    # main. Only the verified dashboard request overrides the occupied-room gate.
    [[ "${MYGO_LIVE_DEFER_ACTIVE_ROOMS:-0}" == 1 && -n "$previous" ]] || return 0
    [[ -z "$requested_revision" || "$requested_revision" != "$approved_revision" ]] || return 0
    local players
    players=$(
        curl --disable --noproxy '*' --fail --silent --show-error --max-time 3 "http://127.0.0.1:$live_port/rooms" |
            "$python" -I -c '
import json
import sys

rooms = json.load(sys.stdin)["rooms"]
assert isinstance(rooms, list)
counts = [room["players"] for room in rooms]
assert all(type(count) is int and count >= 0 for count in counts)
print(sum(counts))
'
    ) || die 'Unable to verify active room occupancy'
    if [[ "$players" != 0 ]]; then
        printf 'mygo-live: deferring %s while %s players are online\n' "$revision" "$players"
        exit 0
    fi
}

prepare_candidate_env() {
    # No login keys, room storage, deployment request path or dashboard listener.
    stage_app=("${as_app[@]}")
    local name
    for name in MYGO_MAX_ROOM_PLAYERS MYGO_MAYOIUTA_DIR MYGO_TANEBI_DIR \
        MYGO_LIVE_MAYOIUTA_VERSION MYGO_LIVE_TANEBI_VERSION; do
        if [[ -n "${!name:-}" ]]; then
            stage_app+=("$name=${!name}")
        fi
    done
}

check_concerts() {
    # Always run the candidate's code as the service user, including probes.
    "${stage_app[@]}" "$release/.venv/bin/python" -I "$release/deploy/check_concerts.py" "$@"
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

deploy_request() {
    [[ -n "$request_file" ]] || return 0
    "$python" -I - "$request_file" "$account_uid" "$1" <<'PY_MARKER'
import os
import re
import stat
import sys

request_path, owner, operation = sys.argv[1:]
owner_uid = int(owner)
directory, name = os.path.split(request_path)
inflight = "deployment.inflight"
try:
    directory_fd = os.open(directory, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
except FileNotFoundError:
    sys.exit(0)

def valid_file(info):
    return (stat.S_ISREG(info.st_mode) and info.st_uid == owner_uid
            and info.st_size == 41 and (info.st_mode & 0o022) == 0)

try:
    try:
        os.unlink(inflight, dir_fd=directory_fd)
    except FileNotFoundError:
        pass
    if operation == "clear":
        sys.exit(0)

    try:
        info = os.stat(name, dir_fd=directory_fd, follow_symlinks=False)
        if not valid_file(info):
            if not stat.S_ISDIR(info.st_mode):
                os.unlink(name, dir_fd=directory_fd)
            sys.exit("mygo-live: ignoring an invalid deployment request file")
        os.replace(name, inflight, src_dir_fd=directory_fd, dst_dir_fd=directory_fd)
    except FileNotFoundError:
        sys.exit(0)

    flags = os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK
    with os.fdopen(os.open(inflight, flags, dir_fd=directory_fd), "rb", buffering=0) as request:
        if not valid_file(os.fstat(request.fileno())):
            sys.exit("mygo-live: ignoring an invalid deployment request file")
        contents = request.read(42)
    if re.fullmatch(rb"[0-9a-f]{40}\n", contents) is None:
        sys.exit("mygo-live: ignoring a malformed deployment request SHA")
    print(contents[:-1].decode("ascii"))
finally:
    os.close(directory_fd)
PY_MARKER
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
    deploy_request clear || printf 'mygo-live: could not clear the deployment request\n' >&2
    exit "$status"
}

trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

requested_revision=$(deploy_request claim) || requested_revision=

github_main_revision() {
    "${github[@]}" "https://api.github.com/repos/$upstream/git/ref/heads/main" |
        "$python" -I -c '
import json, sys
ref = json.load(sys.stdin)
assert ref["ref"] == "refs/heads/main" and ref["object"]["type"] == "commit"
print(ref["object"]["sha"])
'
}

approved_revision=
if [[ "${MYGO_LIVE_REQUIRE_DEPLOY_WORKFLOW:-0}" == 1 ]]; then
    approved_revision=$(
        "${github[@]}" "https://api.github.com/repos/$upstream/actions/workflows/deploy-production.yml/runs?branch=main&event=push&per_page=1" |
            "$python" -I -c '
import json
import sys

runs = json.load(sys.stdin)["workflow_runs"]
if runs:
    run = runs[0]
    if (run["head_branch"] == "main" and run["event"] == "push"
            and run["status"] == "completed" and run["conclusion"] == "success"):
        print(run["head_sha"])
'
    ) || die 'Unable to verify the production workflow'
    [[ -n "$approved_revision" ]] || exit 0
    [[ "$approved_revision" =~ ^[0-9a-f]{40}$ ]] || die 'GitHub returned an invalid workflow commit SHA'
    [[ "$previous" != "$releases/$approved_revision" ]] || exit 0
fi

revision=$(github_main_revision) || die 'Unable to read the upstream main ref'
[[ "$revision" =~ ^[0-9a-f]{40}$ ]] || die 'GitHub returned an invalid commit SHA'
[[ -z "$approved_revision" || "$revision" == "$approved_revision" ]] || exit 0
release="$releases/$revision"
if [[ "$previous" == "$release" ]] || [[ -f "$skipped" && "$(< "$skipped")" == "$revision" ]]; then
    exit 0
fi

defer_while_busy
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

preserve_direct_wss
prepare_candidate_env
if ( : <"/dev/tcp/127.0.0.1/$stage_port" ) 2>/dev/null; then
    die 'The staging port is already in use'
fi
(
    cd "$release"
    exec "${stage_app[@]}" .venv/bin/python -m server.app --host 127.0.0.1 --port "$stage_port"
) &
candidate=$!
wait_for_health "$stage_port" "$candidate" || die 'The staged server failed its health check'
if [[ -n "${MYGO_MAYOIUTA_DIR:-}" ]]; then
    staged_playlist=$(check_concerts "$stage_port") || die 'The staged performance check failed'
    [[ "$staged_playlist" =~ ^[0-9a-f]{64}$ ]] || die 'Invalid staged playlist digest'
fi
stop_candidate

if [[ -n "$incomplete" ]]; then
    chown -hR "root:$group" -- "$release"
    chmod -R u=rwX,g=rX,o= -- "$release"
    rm -f -- "$release/.ready"
    printf '%s\n' "$revision" >"$release/.ready"
    incomplete=
fi

if [[ -n "$requested_revision" && "$requested_revision" == "$approved_revision" ]]; then
    printf 'mygo-live: processing dashboard deployment request for %s\n' "$revision"
fi

if [[ -n "$approved_revision" ]]; then
    latest=$(github_main_revision) || die 'Unable to recheck the upstream main ref'
    if [[ "$latest" != "$approved_revision" ]]; then
        printf 'mygo-live: main moved after validating %s, waiting for the new workflow\n' "$approved_revision"
        exit 0
    fi
fi

defer_while_busy
rollback=1
switch_release "$release"
systemctl restart "$service"
wait_for_health "$live_port" && systemctl is-active --quiet "$service" || die 'The activated server failed its health check'
if [[ -n "${MYGO_MAYOIUTA_DIR:-}" ]]; then
    check_concerts "$live_port" --match "$staged_playlist" >/dev/null || die 'The activated performance check failed'
fi
check_dashboard || die 'The activated dashboard failed HTTPS or session endpoint validation'
rollback=0
if [[ "$(readlink -f -- "$current")" == "$release" ]]; then
    prune_old_releases
fi
printf 'mygo-live: deployed upstream main %s\n' "$revision"
