import importlib.util
import io
import json
from pathlib import Path
import tarfile
import tempfile
import unittest

def script(name):
    spec=importlib.util.spec_from_file_location(name,Path(__file__).parents[2]/'scripts'/(name+'.py'))
    mod=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

delta=script('static-delta')
deploy=script('activate-server')

class DeltaTest(unittest.TestCase):
    def test_media_reuse_revalidate_activate_and_rollback(self):
        with tempfile.TemporaryDirectory() as tmp:
            work=Path(tmp).resolve()
            root=work/'site'
            media=root/'static/kb-voice'
            media.mkdir(parents=True)
            (media/'a.mp3').write_bytes(b'same')
            (media/'b.mp3').write_bytes(b'old')
            (root/'index.html').write_bytes(b'before')
            (root/'untouched').write_bytes(b'other')
            sha='f'*40
            with tarfile.open(work/'full.tar.gz','w:gz') as archive:
                for name,data in {'index.html':b'after','learning.html':b'go','assets/ui.js':b'code',
                                  'kidbridge-release.json':json.dumps({'commit':sha}).encode(),
                                  'static/kb-voice/a.mp3':b'same','static/kb-voice/b.mp3':b'new'}.items():
                    item=tarfile.TarInfo(name)
                    item.size=len(data)
                    archive.addfile(item,io.BytesIO(data))
            delta.pack(work/'full.tar.gz',work,delta.inventory(root))
            self.assertEqual(list(json.loads((work/'reuse.json').read_text())),['static/kb-voice/a.mp3'])
            (media/'a.mp3').write_bytes(b'changed')
            with self.assertRaises(ValueError):
                delta.verify(root,work/'reuse.json')
            (media/'a.mp3').write_bytes(b'same')
            delta.verify(root,work/'reuse.json')
            receipt=deploy.activate(root,work/'site.tar.gz',sha)
            self.assertEqual((media/'b.mp3').read_bytes(),b'new')
            deploy.rollback(root,receipt)
            self.assertEqual((media/'b.mp3').read_bytes(),b'old')
            self.assertEqual((media/'a.mp3').read_bytes(),b'same')
            self.assertEqual((root/'untouched').read_bytes(),b'other')
