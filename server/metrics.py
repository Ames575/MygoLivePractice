"""Read-only host and relay process measurements for the private dashboard."""

import os
import shutil
import time
from pathlib import Path


class ServerMetrics:
    def __init__(self, proc_path: Path = Path("/proc"), disk_path: Path = Path(__file__).parent):
        self._proc_path = proc_path
        self._disk_path = disk_path
        self._started = time.monotonic()
        self._last_cpu: tuple[float, int, int] | None = None
        self._cpu_percent: float | None = None

    def _sample_cpu(self, now: float) -> float | None:
        previous = self._last_cpu
        if previous is not None and now - previous[0] < 1:
            return self._cpu_percent
        self._cpu_percent = None
        try:
            with (self._proc_path / "stat").open(encoding="ascii") as file:
                label, *fields = file.readline().split()
            # guest and guest_nice are already included in user and nice.
            ticks = [int(field) for field in fields[:8]]
            if label != "cpu" or len(ticks) != 8 or any(value < 0 for value in ticks):
                raise ValueError("Invalid /proc/stat CPU counters")
            total, idle = sum(ticks), ticks[3] + ticks[4]
        except (OSError, ValueError):
            self._last_cpu = None
            return None
        self._last_cpu = (now, total, idle)
        if previous is not None:
            total_delta, idle_delta = total - previous[1], idle - previous[2]
            if total_delta > 0 and 0 <= idle_delta <= total_delta:
                self._cpu_percent = round(100 * (total_delta - idle_delta) / total_delta, 1)
        return self._cpu_percent

    def _memory(self) -> dict[str, int] | None:
        values = {}
        try:
            with (self._proc_path / "meminfo").open(encoding="ascii") as file:
                for line in file:
                    key, _, value = line.partition(":")
                    if key in ("MemTotal", "MemAvailable"):
                        amount, unit = value.split()
                        if unit != "kB":
                            return None
                        values[key] = int(amount) * 1024
            total, available = values["MemTotal"], values["MemAvailable"]
        except (OSError, KeyError, ValueError):
            return None
        if total <= 0 or not 0 <= available <= total:
            return None
        return {"used_bytes": total - available, "total_bytes": total}

    def _rss(self) -> int | None:
        try:
            with (self._proc_path / "self" / "statm").open(encoding="ascii") as file:
                pages = int(file.readline().split()[1])
            page_size = os.sysconf("SC_PAGE_SIZE")
        except (AttributeError, OSError, IndexError, ValueError):
            return None
        return pages * page_size if pages >= 0 and page_size > 0 else None

    def snapshot(self) -> dict:
        now = time.monotonic()
        try:
            load = list(os.getloadavg())
        except (AttributeError, OSError):
            load = None
        try:
            disk = shutil.disk_usage(self._disk_path)
        except OSError:
            usage = None
        else:
            usage = {"used_bytes": disk.used, "total_bytes": disk.total}
        return {
            "load_average": load,
            "cpu_count": os.cpu_count() or 1,
            "cpu_percent": self._sample_cpu(now),
            "memory": self._memory(),
            "disk": usage,
            "rss_bytes": self._rss(),
            "uptime_seconds": int(now - self._started),
        }
