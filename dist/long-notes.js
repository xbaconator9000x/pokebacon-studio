// Long explanations in browsing screens fold to two lines; tap to read.
// Confirmations (screens with a footer button), alerts and status lines are
// never folded.
const LIMIT = 150;
export const foldable = (p, confirming) =>
  !confirming && !p.id && !p.getAttribute("role") && !p.classList?.contains("no-fold") && !p.closest(".callout,details,[aria-live],.tutorial-steps,.no-fold,li") &&
  !p.querySelector("a,button,input,select") && p.textContent.trim().length > LIMIT;

export function foldLongNotes(body, footer) {
  const toggle = (p) => p.setAttribute("aria-expanded", String(p.getAttribute("aria-expanded") !== "true"));
  const apply = () => {
    for (const p of body.querySelectorAll("p")) {
      const fold = foldable(p, !footer.hidden) || (p.classList.contains("long-note") && footer.hidden);
      if (fold && !p.classList.contains("long-note")) {
        p.classList.add("long-note");
        p.tabIndex = 0;
        p.setAttribute("aria-expanded", "false");
      } else if (!fold && p.classList.contains("long-note")) {
        p.classList.remove("long-note");
        p.removeAttribute("tabindex");
        p.removeAttribute("aria-expanded");
      }
    }
  };
  body.addEventListener("click", (e) => {
    const p = e.target.closest?.(".long-note");
    if (p) toggle(p);
  });
  body.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target.classList?.contains("long-note")) {
      e.preventDefault();
      toggle(e.target);
    }
  });
  const watch = new MutationObserver(apply);
  watch.observe(body, { childList: true, subtree: true });
  watch.observe(footer, { attributes: true, attributeFilter: ["hidden"] });
  apply();
}
