"""Install the build and exercise the real anonymous session endpoint without SSH."""

import json
import os
import pathlib
import subprocess
import sys
import tempfile
import uuid
from urllib.request import urlopen


def main():
    archive = pathlib.Path("site.tar.gz").resolve()
    commit = os.environ["GITHUB_SHA"]
    with tempfile.TemporaryDirectory(prefix="kidbridge-release-") as directory:
        root = pathlib.Path(directory) / "site"
        root.mkdir()
        receipt = uuid.uuid4().hex
        installed = subprocess.check_output(
            [
                sys.executable,
                "scripts/activate-server.py",
                str(root),
                str(archive),
                commit,
                "--receipt",
                receipt,
            ],
            text=True,
        ).strip()
        if installed != receipt:
            raise RuntimeError("Activation did not return the expected receipt")
        with subprocess.Popen(
            [
                "node",
                "tests/deployment/preview.mjs",
                str(root),
                str(root.parent / "private"),
            ],
            stdout=subprocess.PIPE,
            text=True,
        ) as preview:
            try:
                origin = preview.stdout.readline().strip()
                if not origin.startswith("http://127.0.0.1:"):
                    raise RuntimeError("Release preview did not start")
                with urlopen(origin + "api/storybook/session", timeout=5) as response:
                    if json.load(response) != {"authenticated": False}:
                        raise RuntimeError("Expected an anonymous session")
                env = dict(
                    os.environ,
                    DEPLOY_URL=origin,
                    PRODUCTION_SMOKE_ARTIFACTS="artifacts/release-smoke",
                )
                subprocess.run(
                    ["node", "tests/navigation/production.mjs"],
                    env=env,
                    check=True,
                    timeout=180,
                )
            finally:
                preview.terminate()
                try:
                    preview.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    preview.kill()


if __name__ == "__main__":
    main()
