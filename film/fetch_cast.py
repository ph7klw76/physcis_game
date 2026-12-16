"""Optional local production dependencies. The game never downloads these."""

import json
import shutil
from hashlib import file_digest
from pathlib import Path
from urllib.request import urlopen

root = Path("../actor")
revision = "e4a2f60328ee7c32af585ac4b3cce299e4c8e254"
base = f"https://huggingface.co/digital-avatar/ditto-talkinghead/resolve/{revision}/"


def matches(path, expected):
    if not path.is_file():
        return False
    with path.open("rb") as f:
        return file_digest(f, "sha256").hexdigest() == expected


for name, digest in json.loads(Path("film/models.json").read_text()).items():
    dest = root / name
    if not matches(dest, digest):
        dest.parent.mkdir(exist_ok=True, parents=True)
        partial = dest.with_suffix(dest.suffix + ".part")
        with urlopen(base + name, timeout=120) as response, partial.open("wb") as out:
            shutil.copyfileobj(response, out, 1024 * 1024)
        if not matches(partial, digest):
            raise ValueError(f"Checksum mismatch for {name}")
        partial.replace(dest)
    print("Verified", name)
