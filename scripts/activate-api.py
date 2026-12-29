"""Safely update an existing KidBridge service. No credentials or data in the bundle."""

import argparse
import hashlib
import http.client
import json
import os
from pathlib import Path
import re
import shutil
import sqlite3
import subprocess
import tarfile
import tempfile
import time

LESSON_MODULES = {"countLesson.mjs", "pinyinLesson.mjs"}
MODULES = LESSON_MODULES | {
    "index.mjs",
    "http.mjs",
    "owner.mjs",
    "service.mjs",
    "provider.mjs",
    "activity.mjs",
    "taskBrief.mjs",
    "preview.cjs",
}
ORIGINS = {
    "domestic": "kidbridge.wynsunny.cn",
    "international": "kidbridge.wynsunny.top",
}
INSTALL = Path("/opt/kidbridge")
STATE = Path("/var/lib/kidbridge")
NODE = INSTALL / "node"
APP = INSTALL / "app"


def checksums(root):
    modules = MODULES
    # Backups from earlier installations may lack both checked lesson builders.
    # A candidate must always contain the full manifest (enforced in unpack).
    if not any((root / f).exists() or (root / f).is_symlink() for f in LESSON_MODULES):
        modules = modules - LESSON_MODULES
    # The pre-preview release has seven modules. Back it up as-is.
    if not (root / 'preview.cjs').exists() and not (root / 'preview.cjs').is_symlink():
        modules = modules - {'preview.cjs'}
    if any(not (root / f).is_file() or (root / f).is_symlink() for f in modules):
        raise ValueError("Unexpected module layout")
    return {
        f: hashlib.sha256((root / f).read_bytes()).hexdigest() for f in sorted(modules)
    }


def unpack(path, destination):
    seen = set()
    with tarfile.open(path, "r:gz") as archive:
        for obj in archive:
            if (
                obj.name not in MODULES
                or obj.name in seen
                or not obj.isfile()
                or obj.size > 1024 * 1024
            ):
                raise ValueError("Unexpected API bundle")
            seen.add(obj.name)
            with (
                archive.extractfile(obj) as src,
                (destination / obj.name).open("xb") as target,
            ):
                shutil.copyfileobj(src, target)
    if seen != MODULES:
        raise ValueError("Incomplete API bundle")
    return checksums(destination)


def verify_installation(options):
    if os.geteuid() or APP.is_symlink() or not NODE.is_file():
        raise ValueError("Run on the existing KidBridge service host as root")
    expected = "SITE_ORIGIN=https://" + ORIGINS[options.region]
    if expected not in Path("/etc/kidbridge/service.env").read_text().splitlines():
        raise ValueError("Wrong region for this release")
    if not re.fullmatch("[0-9a-f]{32}", options.receipt):
        raise ValueError("Invalid receipt")
    if not re.fullmatch("[0-9a-f]{40}", options.commit):
        raise ValueError("Invalid release")
    if not re.fullmatch("[0-9a-f]{64}", options.digest):
        raise ValueError("Invalid checksum")
    if options.action != "rollback":
        subprocess.run(["systemctl", "is-active", "--quiet", "kidbridge"], check=True)
        database = STATE / "usage.sqlite"
        conn = sqlite3.connect(database.as_uri() + "?mode=ro", uri=True)
        try:
            if conn.execute(
                "SELECT count(*) FROM calls WHERE time>?",
                (int(time.time() * 1000) - 420000,),
            ).fetchone()[0]:
                raise RuntimeError("Recent generation detected. Retry when idle.")
        finally:
            conn.close()
    return INSTALL / "releases" / options.receipt


def install_modules(source, expected):
    if checksums(source) != expected:
        raise ValueError("Module checksums differ")
    # Only explicitly listed server modules can be replaced. Preserve the unit,
    # provisioned account, site configuration, database and image directory.
    with tempfile.TemporaryDirectory(dir=INSTALL) as temp:
        pending = Path(temp)
        for filename in expected:
            dest = pending / filename
            shutil.copyfile(source / filename, dest)
            dest.chmod(0o644)
        for filename in sorted(expected):
            os.replace(pending / filename, APP / filename)
        for name in MODULES - expected.keys():
            (APP / name).unlink(missing_ok=True)
    if checksums(APP) != expected:
        raise RuntimeError("Installation verification failed")


def restart(host):
    subprocess.run(["systemctl", "restart", "kidbridge"], check=True, timeout=45)
    for _ in range(80):
        conn = http.client.HTTPConnection("127.0.0.1", 18787, timeout=1)
        try:
            conn.request("GET", "/api/storybook/session", headers={"Host": host})
            response = conn.getresponse()
            if response.status == 200 and json.loads(response.read()) == {
                "authenticated": False
            }:
                return
        except (OSError, http.client.HTTPException, ValueError):
            pass
        finally:
            conn.close()
        time.sleep(0.15)
    raise RuntimeError("Service health check failed")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("prepare", "switch", "rollback"))
    parser.add_argument("region", choices=tuple(ORIGINS))
    parser.add_argument("receipt")
    parser.add_argument("commit")
    parser.add_argument("digest")
    args = parser.parse_args()
    os.umask(0o077)
    release = verify_installation(args)
    old, new = release / "previous", release / "candidate"
    manifest = release / "manifest.json"
    if args.action == "prepare":
        archive = Path(__file__).with_name("backend.tar.gz")
        if (
            archive.stat().st_size > 2_000_000
            or hashlib.sha256(archive.read_bytes()).hexdigest() != args.digest
        ):
            raise ValueError("Backend checksum mismatch")
        release.mkdir(mode=0o700, parents=True, exist_ok=False)
        old.mkdir()
        new.mkdir()
        before = checksums(APP)
        after = unpack(archive, new)
        for name in before:
            shutil.copyfile(APP / name, old / name)
        for name in MODULES:
            subprocess.run([NODE, "--check", new / name], check=True)
        if checksums(old) != before:
            raise RuntimeError("Incomplete backup")
        manifest.write_text(
            json.dumps(
                dict(
                    region=args.region,
                    commit=args.commit,
                    digest=args.digest,
                    before=before,
                    after=after,
                )
            )
        )
        print("prepared")
        return
    data = json.loads(manifest.read_text())
    if any(data[key] != getattr(args, key) for key in ("region", "commit", "digest")):
        raise ValueError("Wrong backup")
    before, after = data["before"], data["after"]
    if checksums(old) != before or checksums(new) != after:
        raise ValueError("Invalid backup or candidate")
    if args.action == "rollback":
        if checksums(APP) != after:
            raise ValueError("Service has moved since this release")
        install_modules(old, before)
        restart(ORIGINS[args.region])
        print("rolled-back")
        return
    if checksums(APP) != before:
        raise ValueError("Service changed after preflight")
    try:
        install_modules(new, after)
        restart(ORIGINS[args.region])
    except Exception:
        install_modules(old, before)
        restart(ORIGINS[args.region])
        print("rolled-back")
        raise
    print("switched")


if __name__ == "__main__":
    main()
