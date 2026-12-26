"""Transfer only changed public KidBridge media, while keeping the full CI artifact."""
import hashlib
import json
from pathlib import Path, PurePosixPath
import sys
import tarfile

MEDIA = {'kb-voice', 'kb2-art', 'kb-speech-v1'}


def media(name):
    path = PurePosixPath(name)
    return (len(path.parts) >= 3 and path.parts[0] == 'static' and path.parts[1] in MEDIA
            and '..' not in path.parts and str(path) == name)


def inventory(root):
    if not root.is_absolute() or root.is_symlink() or len(root.parts) < 4 or not root.is_dir():
        raise ValueError('Invalid site root')
    found = {}
    for prefix in MEDIA:
        folder = root / 'static' / prefix
        if folder.is_symlink() or folder.parent.is_symlink():
            continue
        for file in folder.rglob('*'):
            if file.is_file() and not file.is_symlink() and file.resolve().is_relative_to(root.resolve()):
                found[file.relative_to(root).as_posix()] = hashlib.sha256(file.read_bytes()).hexdigest()
    return found


def pack(archive, destination, installed):
    reuse = {}
    with tarfile.open(archive, 'r:gz') as source, tarfile.open(destination / 'site.tar.gz', 'x:gz') as out:
        for member in source:
            if member.isdir():
                continue
            if not member.isfile():
                raise ValueError('Expected regular files only')
            if media(member.name) and member.name in installed:
                digest = hashlib.sha256(source.extractfile(member).read()).hexdigest()
                if digest == installed[member.name]:
                    reuse[member.name] = digest
                    continue
            out.addfile(member, source.extractfile(member))
    (destination / 'reuse.json').write_text(json.dumps(reuse))
    print(f'Reusing {len(reuse)} identical static files')


def verify(root, manifest):
    installed = inventory(root)
    for name, digest in json.loads(manifest.read_text()).items():
        if not media(name) or name not in installed or installed[name] != digest:
            raise ValueError('Static media changed after packaging. Activation stopped.')


if __name__ == '__main__':
    action, path, *args = sys.argv[1:]
    if action == 'inventory':
        print(json.dumps(inventory(Path(path))))
    elif action == 'pack':
        pack(Path(path), Path(args[0]), json.load(sys.stdin))
    elif action == 'verify':
        verify(Path(path), Path(args[0]))
    else:
        raise ValueError('Invalid transfer action')
