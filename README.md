# Saku

Local-first Android password-manager project, with a proposed path to deliver newly created logins over Delta Chat. Licensed under the GNU Affero General Public License v3.0 (see `LICENSE`). Its dependencies are permissive: KeePassJava2 (org.linguafranca.pwdb) is Apache-2.0, and Apache-2.0 code can be carried into an AGPL-3.0 work with its notices kept.

**Development checkpoint only. Do not use for real passwords, accounts, keys, or live sync.**

The earlier protocol prototype was critically broken and is not included here. Its transcript-derived value let an observer derive message keys and decrypt captured traffic; it also lacked safe state-loss, peer-pinning, and rollback handling. See `SPEC.md` and `docs/SECURITY.md`. No security properties are established by this checkpoint.

The roadmap is the [Roadmap ideas](#roadmap-ideas): one line per item, each pointing at its issue.

## Demo APK

The signed synthetic demo APK is published as a direct [GitHub release asset](https://github.com/irvan-putra/saku/releases/download/v0.1.4/saku-v0.1.4.apk); see the [release page](https://github.com/irvan-putra/saku/releases/tag/v0.1.4). Earlier releases were removed from the Releases page on 2026-11-29; their tags remain in git history. It is only the mock screen with fixed synthetic entries: no real vault, network permission, sync or autofill. Every screen shows a persistent "NOT FOR REAL PASSWORDS" banner. **Do not enter real passwords or accounts.** The 0.1.0 full suite ran 13 tests with one documented failure, `com.vanipy.saku.KdbxSpikeTest.readsPykeepassRoundtrip`; the signing workflow reports this failure strictly and rejects any additional unexpected failure.

## What is included

- A synthetic-only Android UI scaffold with fixed demo records. It has no real vault storage, network permission, account, pairing, or Autofill implementation. `VaultGate`'s synthetic-prefix check is a test convention, not a security boundary.
- Host-only storage experiments and small, synthetic interoperability fixtures. The KeePassJava2 2.2.6 reverse-interoperability case fails because of missing `IconID`; that known failure remains visible. A separate, narrow 3.1.0 host spike passes its current tests, but this does not select or endorse a storage implementation.
- A separate compile/DEX/package probe for the 3.1.0 API in the disposable namespace `com.vanipy.saku.storageprobe`. It is not production code and was not run on Android.
- Current requirements and security/storage notes. The previous broken-prototype warning and documentation-only checkpoint history are preserved.

## Design notes

- The current v1 direction is Delta Chat's native end-to-end encryption, with **no forward-secrecy claim** and pinned keys behind a reviewed owner-approval gate. No gate is implemented, and no real sync is enabled.
- Local storage is not selected. Host interoperability samples do not establish Android support, safety, performance, or audit status.
- The full test/build limitations and open work are in `SPEC.md`, `docs/PROTOCOL-EVAL.md`, `docs/SECURITY.md`, and `docs/STORAGE-EVAL.md`.

## Build

Use JDK 17, Gradle 8.2.1, Android SDK 34, and build-tools 33.0.1. Configure an untracked `local.properties`; run `gradle assembleDebug testDebugUnitTest`. The full test suite retains the known 2.2.6 failure described above. The standalone `spikes/storage3` and `spikes/storage3-checkpoint6/host` projects have separate host test tasks. The Android packaging probe lives under `spikes/storage3-checkpoint6/android`.


## Separate receive-state research model

`investigations/durable-checkpoint9/` contains an isolated synthetic SQLite receive-state prototype and its tests/boundaries. It is not part of the Android app or a production transport, authentication, storage, or revocation gate. Its 21 host tests are research evidence only; the directory documents the known races and unimplemented production controls. It does not change the earlier prototype warning or the existing storage-test failures above.

## Roadmap ideas

- **Unlocked-vault pill (idea, for a future real vault).** Password managers keep the vault open for a session. If saku grows a real vault, then while the vault is unlocked, show an Android 16 Live Update (promoted ongoing notification): "Vault unlocked" as the status-bar chip, with one Lock now action. It shows only while the vault is actually open and clears on lock. The demo scaffold has no real vault or session, so this waits on real storage. Below Android 16 it degrades to the normal ongoing notification. Background: [Continue Reading pill](https://vanipy.com/kaji/continue-reading-pill/). Nothing built. Tracked as issue #2.
- **A gate on what the vault page covers.** `tools/coverage.mjs` opens the demo vault in headless Chrome,
  searches it and locks it again, and prints the ranges V8 executed in `site/vault.js` (38/81); the gate
  that reads the figure is not built. Tracked as issue #5.


### Test and build status


The signed root-app qualification ran 13 tests with one known failure, `com.vanipy.saku.KdbxSpikeTest.readsPykeepassRoundtrip`; the full suite is **not green**. The targeted demo-app tests and the root `assembleRelease` build passed. The signed demo was built from the exact source commit attached to the release; no real passwords, accounts, keys or network identities were used.

Older host-only evidence remains separate: the host `assembleDebug` build passed with Gradle limited to one worker and a 512 MiB JVM cap; a separate three-test 3.1.0 host spike passed; the storage probe compiled, DEXed and assembled but was not executed on Android; and a Robolectric native-graphics render passed. Its screenshot is `evidence/main-activity-robolectric.png`, a mock host-rendered screen, not a device screenshot.

The APK binary is distributed separately through the GitHub release above, not stored in this source repository. Passing host tests or compilation does not establish Android runtime support, safe password storage, cryptographic security or readiness for use.
- **PIN gate and offline-cache pattern from Arzipku (idea, reference only).** Arzipku, a family-documents app, keeps files in the user's own Google Drive, stores its PIN only as a PBKDF2 hash, encrypts its offline cache with AES-GCM, holds its Google token in memory, and masks document numbers in its screens while the metadata Sheet underneath is plaintext. If saku grows a real vault, its lock screen, token handling and any offline cache can be checked against that pattern, including the deliberate split between what the screen masks and what storage protects. Background: [Arzipku: family documents in your own Google Drive](https://vanipy.com/kaji/arzipku/). Nothing built. Tracked as issue #3.

- [#4 Measure JVM coverage, then gate it at 100% with no exclusions](https://github.com/irvan-putra/saku/issues/4)
- [#6 Mutation testing: PIT on the JVM unit tests, the gate and the first measurement](https://github.com/irvan-putra/saku/issues/6)

## Research checkpoints

- [Bitwarden password-creation CLI route limits](docs/research/bitwarden-password-cli-route-limits.md) - bounded reading of official docs and terms; no account or live vault tested, and other routes remain unevaluated.
- [HPKE in Tink: privacy without sender authenticity](docs/research/hpke-in-tink-privacy-without-sender-authenticity.md) - official API docs; no custom cryptography implementation or security claim.
- [KeePassDX reuse: baseline qualification and integration boundaries](docs/research/keepassdx-baseline-qualification.md) - pinned source review and negative-test targets; no fork, build, or real vault tested.
- [Cryptography research checkpoint (2026-11-16)](investigations/crypto-research-20261116/RESEARCH.md) - source and library research only; no implementation choice, audit, license change, or usable password vault.
- [Whole Android vault reuse versus KDBX library](investigations/vault-reuse-20261116/RESEARCH.md) - bounded source comparison; not an audit, implementation choice, or usable vault.

## Roadmap

- [#2 Unlocked-vault pill](https://github.com/irvan-putra/saku/issues/2)
- [#3 PIN gate and offline-cache pattern from Arzipku](https://github.com/irvan-putra/saku/issues/3)
- [#4 Measure JVM coverage, then gate it at 100% with no exclusions](https://github.com/irvan-putra/saku/issues/4)
- [#6 Mutation testing: PIT on the JVM unit tests, the gate and the first measurement](https://github.com/irvan-putra/saku/issues/6)
- [#8 Coverage gate red since e9d6b292](https://github.com/irvan-putra/saku/issues/8)


---

Built with AI assistance (Instinct and others). Not everything has been reviewed by Irvan.
