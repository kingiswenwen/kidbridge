import importlib.util
import io
import pathlib
import tarfile
import tempfile
import unittest
from unittest.mock import patch

SPEC = importlib.util.spec_from_file_location(
    "api_release", pathlib.Path(__file__).parents[2] / "scripts/activate-api.py"
)
api = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(api)


class PrivateApiRelease(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.base = pathlib.Path(folder.name)
        self.bundle = self.base / "api.tar.gz"
        self.stage = self.base / "candidate"
        self.stage.mkdir()
        self.app = self.base / "app"
        self.app.mkdir()
        for module in api.MODULES:
            (self.app / module).write_text("old")
        (self.app / "unrelated").write_text("preserve")

    def archive(self, names):
        with tarfile.open(self.bundle, "w:gz") as pack:
            for name in names:
                obj = tarfile.TarInfo(name)
                obj.size = 3
                pack.addfile(obj, io.BytesIO(b"new"))

    def test_updates_only_known_modules_and_can_restore(self):
        self.archive(api.MODULES)
        before = api.checksums(self.app)
        digest = api.unpack(self.bundle, self.stage)
        backup = self.base / "old"
        backup.mkdir()
        for name in api.MODULES:
            (backup / name).write_text("old")
        with (
            patch.object(api, "INSTALL", self.base),
            patch.object(api, "APP", self.app),
        ):
            api.install_modules(self.stage, digest)
            self.assertEqual(api.checksums(self.app), digest)
            self.assertEqual((self.app / "unrelated").read_text(), "preserve")
            api.install_modules(backup, before)
            self.assertEqual(api.checksums(self.app), before)

    def test_rejects_unexpected_paths_or_incomplete_packages(self):
        for i, bad in enumerate(
            [
                ["../index.mjs"],
                ["owner.json"],
                ["service.env"],
                ["app/index.mjs"],
                ["index.mjs"],
                ["index.mjs"] * 2,
            ]
        ):
            self.archive(bad)
            place = self.base / str(i)
            place.mkdir()
            with self.assertRaises(ValueError):
                api.unpack(self.bundle, place)
        self.assertFalse((self.base / "index.mjs").exists())

    def test_rejects_modified_sources_before_copy(self):
        self.archive(api.MODULES)
        before = api.checksums(self.app)
        digest = api.unpack(self.bundle, self.stage)
        (self.stage / "provider.mjs").write_text("different")
        with (
            patch.object(api, "INSTALL", self.base),
            patch.object(api, "APP", self.app),
        ):
            with self.assertRaises(ValueError):
                api.install_modules(self.stage, digest)
        self.assertEqual(api.checksums(self.app), before)

    def test_can_install_and_roll_back_the_first_preview_worker(self):
        backup = self.base / 'before-preview'
        backup.mkdir()
        for name in api.MODULES - {'preview.cjs'}:
            (backup / name).write_text('old')
        self.archive(api.MODULES)
        after = api.unpack(self.bundle, self.stage)
        before = api.checksums(backup)
        with patch.object(api, 'INSTALL', self.base), patch.object(api, 'APP', self.app):
            api.install_modules(self.stage, after)
            self.assertTrue((self.app / 'preview.cjs').exists())
            api.install_modules(backup, before)
            self.assertFalse((self.app / 'preview.cjs').exists())
            self.assertEqual(api.checksums(self.app), before)

    def test_restores_old_installation_without_checked_builders(self):
        backup = self.base / 'before-lessons'
        backup.mkdir()
        for name in api.MODULES - api.LESSON_MODULES:
            (backup / name).write_text('old')
        self.archive(api.MODULES)
        after = api.unpack(self.bundle, self.stage)
        before = api.checksums(backup)
        with patch.object(api, 'INSTALL', self.base), patch.object(api, 'APP', self.app):
            api.install_modules(self.stage, after)
            api.install_modules(backup, before)
            self.assertEqual(api.checksums(self.app), before)
            for name in api.LESSON_MODULES:
                self.assertFalse((self.app / name).exists())
            self.archive(set(before))
            incomplete = self.base / 'incomplete'
            incomplete.mkdir()
            with self.assertRaises(ValueError):
                api.unpack(self.bundle, incomplete)
