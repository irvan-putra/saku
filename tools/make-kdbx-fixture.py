#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Write the public synthetic KDBX fixture with a pinned pykeepass.

The fixture had no recorded producer, so when KeePassJava2 2.2.6 stopped reading
it there was no way to tell which side was out of step. This is that producer:
pykeepass 4.2.0, synthetic data only, the same two entries
tools/check-kdbx-fixtures.py expects.

    pip install pykeepass==4.2.0
    python3 tools/make-kdbx-fixture.py            write the fixture and print its sha256

Then update FIXTURES in tools/check-kdbx-fixtures.py with the hash it prints.

Synthetic data only. This says nothing about Android, memory bounds, or files
written by KeePassDX.
"""

import hashlib
import sys
from importlib.metadata import version
from pathlib import Path

REQUIRED = "4.2.0"  # install exactly: pip install pykeepass==4.2.0
PASSWORD = "SYNTHETIC-master"
PATHS = (
    Path("app/src/test/resources/saku-pykeepass-roundtrip.kdbx"),
    Path("spikes/storage3/src/test/resources/saku-pykeepass-roundtrip.kdbx"),
    Path("spikes/storage3-checkpoint6/host/src/test/resources/saku-pykeepass-roundtrip.kdbx"),
)
ENTRIES = (
    ("example.test", "SYNTHETIC-spike"),
    ("python-roundtrip.test", "SYNTHETIC-from-python"),
)


def main() -> int:
    found = version("pykeepass")
    if found != REQUIRED:
        print(f"pykeepass {REQUIRED} required, found {found}", file=sys.stderr)
        return 1
    from pykeepass import PyKeePass, create_database

    root = Path(__file__).resolve().parent.parent
    first = root / PATHS[0]
    first.parent.mkdir(parents=True, exist_ok=True)
    if first.exists():
        first.unlink()
    kp = create_database(str(first), password=PASSWORD)
    group = kp.add_group(kp.root_group, "sites")
    for title, password in ENTRIES:
        kp.add_entry(group, title, "demo-user", password, url=title)
    kp.save()

    body = first.read_bytes()
    for rel in PATHS[1:]:
        target = root / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(body)

    read_back = PyKeePass(str(first), password=PASSWORD)
    got = {e.title: e.password for e in read_back.entries}
    for title, password in ENTRIES:
        if got.get(title) != password:
            print(f"read back wrong: {title} -> {got.get(title)!r}", file=sys.stderr)
            return 1
    print("pykeepass", found, "wrote", len(ENTRIES), "entries")
    print("sha256", hashlib.sha256(body).hexdigest())
    return 0


if __name__ == "__main__":
    sys.exit(main())
