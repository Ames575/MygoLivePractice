"""Keep the dashboard TLS listener up while its certificate is renewed."""

import logging
import ssl
from pathlib import Path
from time import monotonic


_CHECK_INTERVAL_SECONDS = 10
_logger = logging.getLogger(__name__)


def _server_context(cert: Path, key: Path) -> ssl.SSLContext:
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.minimum_version = ssl.TLSVersion.TLSv1_2
    context.load_cert_chain(cert, key)
    return context


def _file_version(path: Path) -> tuple[int, int, int, int]:
    info = path.stat()
    return info.st_dev, info.st_ino, info.st_mtime_ns, info.st_size


def load_dashboard_tls(cert: str, key: str) -> ssl.SSLContext:
    cert_path, key_path = Path(cert), Path(key)

    def version():
        return _file_version(cert_path), _file_version(key_path)

    loaded_version = version()
    listener = current = _server_context(cert_path, key_path)
    next_check = monotonic() + _CHECK_INTERVAL_SECONDS
    reload_failed = False

    def select_certificate(connection, _name, _initial_context):
        nonlocal current, loaded_version, next_check, reload_failed
        now = monotonic()
        if now >= next_check:
            next_check = now + _CHECK_INTERVAL_SECONDS
            try:
                candidate_version = version()
                if candidate_version != loaded_version:
                    candidate = _server_context(cert_path, key_path)
                    if version() == candidate_version:
                        current, loaded_version = candidate, candidate_version
                        reload_failed = False
            except (OSError, ValueError):
                if not reload_failed:
                    _logger.warning("Dashboard TLS renewal is unreadable; keeping the current certificate")
                    reload_failed = True

        # The callback also runs for connections to an IP without SNI.
        if connection.context is not current:
            connection.context = current

    listener.sni_callback = select_certificate
    return listener
