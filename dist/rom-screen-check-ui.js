/* "Check my ROM": run every screen reader on the opened ROM and show the result. */
import { CHECKS, romHeader, runCheck, reportText } from "./rom-screen-check.js";

export function romScreenCheck(api) {
  let reader = null,
    result = null;
  const $ = (s) => document.querySelector(s);
  const pause = () => new Promise((resolve) => setTimeout(resolve, 30));

  function render() {
    const { header, rows } = result, esc = api.esc;
    const ready = rows.filter((r) => r.found).length, asked = rows.filter((r) => r.found !== null).length;
    api.modal.replace(
      "Check my ROM",
      `<p><b>${esc(header.title || "(blank)")}</b> · ${esc(header.code || "????")}</p>
<p>${header.game ? `${ready} of ${asked} found.` : "Only FireRed, LeafGreen and Emerald based ROMs are supported, so nothing was checked."}</p>
<ul class="rom-check">${rows.map((r) => `<li data-check="${r.id}"><b>${r.found === null ? "–" : r.found ? "✓" : "✗"} ${esc(r.name)}</b><br><small>${r.found === null ? "Not applicable: " : r.found ? "Found: " : "Not found: "}${esc(r.detail)}</small></li>`).join("")}</ul>
<div class="chip-bar"><button type="button" id="romCheckCopy">Copy report</button><button type="button" id="romCheckSave">Save report</button></div>
<textarea id="romCheckText" rows="6" readonly aria-label="Report" hidden>${esc(reportText(header, rows))}</textarea>
<p class="ui-note">Nothing is changed. The report holds the ROM header, what was found and where, with no pictures or text from the game. Found does not prove the screen looks right: check changes in Playtest.</p>`,
      null,
      "Done",
    );
    const text = $("#romCheckText").value;
    $("#romCheckCopy").onclick = async () => {
      try {
        await navigator.clipboard.writeText(text);
        api.toast("Report copied");
      } catch {
        // No clipboard here: show the text so it can be selected by hand.
        const box = $("#romCheckText");
        box.hidden = false;
        box.select();
      }
    };
    $("#romCheckSave").onclick = () => Promise.resolve(api.save(new Blob([text], { type: "text/plain" }), "rom screen check.txt")).catch(api.error);
  }

  async function open() {
    if (!api.session()) {
      api.modal("Check my ROM", `<p>Open your GBA ROM to see which of its menus can be edited.</p><button type="button" id="romCheckOpen" class="primary">Choose GBA ROM</button>`);
      $("#romCheckOpen").onclick = () => api.pickROM("romcheck");
      return;
    }
    api.modal("Check my ROM", '<p id="romCheckProgress">Reading the ROM…</p>');
    const session = api.session();
    if (reader !== session.reader) {
      const bytes = session.reader.bytes, header = romHeader(bytes), rows = [];
      for (const check of header.game ? CHECKS : []) {
        const progress = $("#romCheckProgress");
        if (!progress) return; // closed while running
        progress.textContent = `Checking ${check[1]}… (${rows.length + 1} of ${CHECKS.length})`;
        await pause();
        rows.push(runCheck(bytes, check));
      }
      if (!$("#romCheckProgress")) return;
      reader = session.reader;
      result = { header, rows };
    }
    render();
  }

  return { open };
}
