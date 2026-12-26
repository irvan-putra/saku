# KeePassJava2 3.1.0 host interop spike

Source/testing artifact only. Synthetic passwords only, no real vault, no network.
Not a chosen dependency: 2.2.6 and 3.1.0 are both still candidates.

Run by `.github/workflows/saku-storage3-spike.yml` (`gradle test`, JDK 17, heap capped at
256 MiB). It loads both committed fixtures with the 3.1.0 API, checks the expected fields,
saves, and re-reads what it saved.

## The cause this spike is chasing

`2.2.6`'s `org.linguafranca.pwdb.kdbx.simple.SimpleDatabase` requires an `<IconID>` element on
every entry. The kdbx format makes that element optional, and pykeepass 4.2.0 omits it by
default (verified by decrypting `saku-pykeepass-roundtrip.kdbx`: each entry carries UUID,
Times, four String fields and AutoType, no IconID). So 2.2.6 fails on a well-formed file with
`ValueRequiredException`. That is a limitation of the library, not a defect in the file, and
`app/src/test/java/com/vanipy/saku/KdbxSpikeTest.kt` is left asserting the real requirement
rather than being relaxed to fit the library.

3.1.0 is a different API, not a version bump: the kdbx implementation is
`org.linguafranca.pwdb.kdbx.jackson.KdbxDatabase` with `org.linguafranca.pwdb.format.KdbxCredentials`,
XML through Jackson instead of simpleframework. There is no 3.x `KeePassJava2-simple` artifact.

## What it does and does not establish

Establishes: 3.1.0 reads the 2.2.6 fixture and the pykeepass 4.2.0 fixture, returns the expected
values, and re-reads its own output. The workflow first `cmp`s the pykeepass fixture against
`app/src/test/resources/saku-pykeepass-roundtrip.kdbx`, so the run is on the bytes the app test
reads, and the test prints each fixture's sha256 into the log.

Does not establish: a fuzz campaign, resource bounds, hostile KDF cost or header allocation
limits, Android runtime behavior, or general interoperability. See
`spikes/storage3-checkpoint6/README.md` for the earlier host and packaging probes.
