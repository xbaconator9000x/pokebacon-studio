# Compiled title-layer verification, 4.84.0 draft

Tested against PR #285 base `0cbcd96e0672a877e7f04a5afb14e1cdbde7a364`. Four exact original user-supplied compiled ROMs were tested privately. No commercial graphics, audio, ROM or save is included here.

| Reviewed profile | Queued changed bytes | Native title frame | Changed LCD pixels |
|---|---:|---:|---:|
| FireRed US 1.0 | 619 | 3600 | 8001 |
| FireRed US 1.1 | 619 | 3600 | 8001 |
| Emerald US | 1162 | 4000 | 29680 |
| Heart & Soul 2.0.6 | 1218 | 3600 | 31350 |

Each test used a synthetic two-colour rectangle on the exact reviewed static layer. Source hashes and native pointers were validated by the planner. The actual project hex queue was serialized and reopened, then exported through the native writer; all four outputs were byte-identical to the corresponding disposable mGBA-boot-tested output. Every write was inside the profile's reviewed ranges; Emerald's shared palette remained unchanged. An overlapping writer operation was refused before mutation in every case.

The Emerald layer becomes visible only after its existing native timing permits it (no pixel difference between frames 2400 and 3400; tested visible at 3800 and 4000). This is expected, not a timing edit. Other native composited title layers remain in place.

A 412 × 915 Chromium viewport additionally exercised the production Title Workshop module using an isolated API fixture, with an actual privately supplied FireRed US 1.0 session. PNG upload, native preview, queue, serialized reopen, undo, redo and RomOutput all passed; the resulting 619-byte edit matched the emulator-tested output exactly. No browser errors were emitted. This is not a claim of full app-shell or signed APK validation.

Focused existing title and tutorial tests passed 31/31; the new synthetic writer regression passed 2/2. Unsupported animated/native title controls, custom Yellow runtime and cross-engine opening replacement remain locked. This is review evidence, not a release.
