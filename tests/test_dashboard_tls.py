import asyncio
import shutil
import ssl
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from server.dashboard_tls import load_dashboard_tls


@unittest.skipUnless(shutil.which("openssl"), "openssl is needed to generate test certificates")
class DashboardTLSTest(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        directory = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.first = self._make_certificate(directory, "first")
        self.second = self._make_certificate(directory, "second")
        self.cert = directory / "dashboard.pem"
        self.key = directory / "dashboard.key"
        self.trust = directory / "trust.pem"
        self.trust.write_bytes(self.first[0].read_bytes() + self.second[0].read_bytes())
        self._publish(self.first)

    def _make_certificate(self, directory, label):
        cert = directory / f"{label}.pem"
        key = directory / f"{label}.key"
        subprocess.run([
            "openssl", "req", "-new", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1",
            "-subj", f"/CN={label}", "-addext", "subjectAltName=IP:127.0.0.1",
            "-out", str(cert), "-keyout", str(key),
        ], check=True, capture_output=True)
        return cert, key

    def _publish(self, pair):
        shutil.copyfile(pair[0], self.cert)
        shutil.copyfile(pair[1], self.key)

    async def test_ip_tls_rotation_retains_existing_connection_and_recovers_from_bad_pair(self):
        now = 0
        with patch("server.dashboard_tls.monotonic", side_effect=lambda: now):
            server_context = load_dashboard_tls(str(self.cert), str(self.key))
            callback = server_context.sni_callback
            server_names = []

            def record_sni(connection, name, context):
                server_names.append(name)
                return callback(connection, name, context)

            server_context.sni_callback = record_sni
            client_context = ssl.create_default_context(cafile=str(self.trust))

            async def echo(reader, writer):
                try:
                    while line := await reader.readline():
                        writer.write(line)
                        await writer.drain()
                finally:
                    writer.close()
                    await writer.wait_closed()

            server = await asyncio.start_server(echo, "127.0.0.1", 0, ssl=server_context)

            async def connect():
                reader, writer = await asyncio.open_connection(
                    "127.0.0.1", server.sockets[0].getsockname()[1],
                    ssl=client_context, server_hostname="127.0.0.1",
                )
                return reader, writer

            def certificate(writer):
                return writer.get_extra_info("ssl_object").getpeercert(binary_form=True)

            async with server:
                reader, writer = await connect()
                try:
                    initial = certificate(writer)
                    self.assertEqual(initial, ssl.PEM_cert_to_DER_cert(self.first[0].read_text()))
                    self._publish(self.second)
                    _, early = await connect()
                    self.assertEqual(certificate(early), initial)
                    early.close()
                    await early.wait_closed()

                    shutil.copyfile(self.first[1], self.key)
                    now = 11
                    with self.assertLogs("server.dashboard_tls", level="WARNING"):
                        _, invalid = await connect()
                    self.assertEqual(certificate(invalid), initial)
                    invalid.close()
                    await invalid.wait_closed()

                    self._publish(self.second)
                    now = 22
                    _, renewed = await connect()
                    self.assertEqual(certificate(renewed), ssl.PEM_cert_to_DER_cert(self.second[0].read_text()))
                    renewed.close()
                    await renewed.wait_closed()

                    writer.write(b"existing connection\n")
                    await writer.drain()
                    self.assertEqual(await reader.readline(), b"existing connection\n")
                    self.assertEqual(server_names, [None, None, None, None])
                finally:
                    writer.close()
                    await writer.wait_closed()
