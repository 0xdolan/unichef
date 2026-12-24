# SPDX-License-Identifier: GPL-3.0-or-later
"""PPA uploads retry when Launchpad refuses one (NFR-023).

uv run --with pytest==9.2.0 pytest scripts
"""

import os
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent.parent
SCRIPT = ROOT / "scripts/deb/dput-retry.sh"


Result = tuple[subprocess.CompletedProcess[str], list[str]]


def _run(tmp_path: Path, fail_times: int, tries: int) -> Result:
    """Run dput-retry.sh against a fake dput that fails `fail_times` times, then succeeds."""
    bin_dir = tmp_path / "bin"
    bin_dir.mkdir()
    calls = tmp_path / "calls"
    fake = bin_dir / "dput"
    fake.write_text(
        "#!/usr/bin/env bash\n"
        f'echo "$*" >> "{calls}"\n'
        f'n=$(wc -l < "{calls}")\n'
        f'if ((n <= {fail_times})); then echo "550 Requested action not taken" >&2; exit 1; fi\n',
        "utf-8",
    )
    fake.chmod(0o755)
    changes = tmp_path / "unichef_1.0.0-1~ppa1~resolute1_source.changes"
    changes.write_text("", "utf-8")
    env = {
        **os.environ,
        "PATH": f"{bin_dir}{os.pathsep}{os.environ['PATH']}",
        "PPA_UPLOAD_TRIES": str(tries),
        "PPA_UPLOAD_WAIT": "0",
    }
    result = subprocess.run(
        ["bash", str(SCRIPT), "ppa:example/test", str(changes)],
        capture_output=True,
        text=True,
        env=env,
        check=False,
    )
    lines = calls.read_text("utf-8").splitlines() if calls.exists() else []
    return result, lines


def test_nfr_023_ppa_upload_retries_a_refused_upload(tmp_path: Path) -> None:
    failures = 2
    result, calls = _run(tmp_path, fail_times=failures, tries=4)
    assert result.returncode == 0, result.stderr
    assert len(calls) == failures + 1
    assert not calls[0].startswith("-f ")
    assert all(c.startswith("-f ppa:example/test ") for c in calls[1:])


@pytest.mark.parametrize("tries", [1, 3])
def test_ppa_upload_gives_up_after_the_last_try(tmp_path: Path, tries: int) -> None:
    result, calls = _run(tmp_path, fail_times=99, tries=tries)
    assert result.returncode == 1
    assert len(calls) == tries
    assert f"refused {tries} times" in result.stderr
