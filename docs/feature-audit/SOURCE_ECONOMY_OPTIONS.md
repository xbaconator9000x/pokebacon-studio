# Source Economy settings — draft R122

Features > Economy offers two independent reviewed source controls for
stock FireRed and Emerald. Trainer prize money uses 100% by default, 0%
removes trainer prize money and up to 500% scales the actual native prize,
after trainer class, level, double/two-opponent and existing held-item
multipliers. Modified rewards cap at 99,999 (native five-digit display);
the threshold is checked before multiplication to avoid overflow. Wallet
limit and Pay Day, scripted rewards, shops, prices and items stay native.
Choosing 100 restores the original source exactly rather than applying a
new cap to the native calculation.

Whiteout controls intentionally differ by stock engine: FireRed scales
its existing badge/highest-level penalty (0–500%, default 100%), in the
shared function used by both the money-loss text and actual deduction.
It cannot exceed the wallet. Emerald exposes the fraction of the current
wallet lost (0–100%, default 50%), with remaining wallet rounded down as
in stock. Zero keeps all money. Both preserve healing, story cleanup and
respawn. No changes to save layout, general money functions, other rewards
or other mechanics.

Source admission checks complete exact reviewed functions and the stock
wallet primitives, including the FireRed badge table/callers and Emerald's
two-opponent prize calculator. A modified, ambiguous or unsupported source
is refused rather than guessed. Only the exact controlled lines change;
stock values restore byte-exact LF/CRLF originals. Tested with pinned
public pret source components using actual source ZIP export/reimport and
host C compilation/execution of edited native functions against original
mock wallets, trainers and field callbacks. Includes normal/double/secret
base prizes, zero payout, cap and wallet saturation, loss clamped to
wallet, FireRed defeat text consistency, Emerald odd-wallet rounding and
heal/warp preservation. No compiled GBA gameplay or physical-device
verification. Actual hosted mobile workflow is added and pending.

References: exact public pret FireRed ce6406d8c2eaf46d543c8a2606de0c3cb1951982
and Emerald d2e25d26edb99e4341377c8c42af1c41e452a635, three C components each,
independent Git blob pins in tests and reviewed QA loader. No ROMs or
proprietary music, assets or private project data included.
