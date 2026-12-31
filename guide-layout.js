// Vertical separators. Read bounds on resize or press, then change a single
// length during the gesture. Portraits and hexes scale through container units.
export function setupLayout(recall, save) {
  const phone = matchMedia("(max-width:780px)");
  const get = (id) => document.getElementById(id);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  function separator(id, limits) {
    const grip = get(id),
      panel = grip.previousElementSibling,
      column = grip.parentElement;
    let size, drag;
    // The stored offer-panel height includes four slots. Fewer offers give
    // the unused height to trios without moving the item grid during a pick.
    const measuredHeight = () => panel.offsetHeight + (size.reserve || 0);
    const pref = () => id + (phone.matches ? ".phone" : "");
    function measure() {
      const {
        min,
        max,
        reserve = 0,
      } = limits(column.clientHeight, panel.clientWidth, phone.matches);
      size = { reserve, min, max: Math.max(min, max) };
      grip.setAttribute("aria-valuemin", size.min);
      grip.setAttribute("aria-valuemax", size.max);
    }
    function change(px, persist = false) {
      const value = clamp(Math.round(px), size.min, size.max);
      panel.classList.add("sized");
      panel.style.setProperty("--split", value + "px");
      grip.setAttribute("aria-valuenow", value);
      if (persist) save(pref(), value);
    }
    function restore() {
      if (drag || !grip.getClientRects().length) return;
      measure();
      const value = recall(pref());
      if (Number.isFinite(value)) change(value);
      else {
        panel.classList.remove("sized");
        panel.style.removeProperty("--split");
        grip.setAttribute("aria-valuenow", measuredHeight());
      }
    }
    grip.title = "Drag to resize · Double-click to reset";
    grip.addEventListener("pointerdown", (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      measure();
      drag = { y: e.clientY, start: measuredHeight(), id: e.pointerId };
      grip.setPointerCapture(e.pointerId);
      document.body.classList.add("resizing");
    });
    grip.addEventListener("pointermove", (e) => {
      if (drag?.id === e.pointerId) change(drag.start + e.clientY - drag.y);
    });
    grip.addEventListener("lostpointercapture", (e) => {
      if (drag?.id !== e.pointerId) return;
      if (measuredHeight() !== drag.start) change(measuredHeight(), true);
      drag = null;
      document.body.classList.remove("resizing");
    });
    const reset = () => {
      save(pref(), null);
      restore();
    };
    grip.addEventListener("dblclick", reset);
    grip.addEventListener("keydown", (e) => {
      if (e.key === "Enter") return reset();
      measure();
      const step = e.shiftKey ? 40 : 12;
      const targets = {
        Home: size.min,
        End: size.max,
        ArrowUp: measuredHeight() - step,
        ArrowDown: measuredHeight() + step,
      };
      if (Object.hasOwn(targets, e.key)) {
        e.preventDefault();
        change(targets[e.key], true);
      }
    });
    const observer = new ResizeObserver(restore);
    observer.observe(grip);
    observer.observe(column);
    window.addEventListener("resize", restore);
  }
  separator("filterGrip", (h, w) => {
    const pad = parseFloat(getComputedStyle(get("legend")).paddingLeft);
    const maxIcon = Math.min(33, (w - 2 * pad - 53) / 6);
    const end = innerWidth <= 1100 ? 330 : Math.ceil(125 + 6 * maxIcon);
    return { min: innerWidth <= 1100 ? 145 : 215, max: Math.min(h - 218, end) };
  });
  separator("boardGrip", (h, w, mobile) => ({
    min: mobile ? 205 : innerWidth <= 1100 ? 240 : 207,
    max: Math.min(
      mobile ? 620 : h - 175,
      Math.round(w * 0.56) + (innerWidth <= 1100 ? 90 : 55),
    ),
  }));
  separator("trioGrip", (h, w, mobile) => {
    const row =
      get("ranking").querySelector(".pick")?.getBoundingClientRect().height ||
      40;
    const reserve = Math.round(
      row * (4 - Number(get("choice").style.getPropertyValue("--slots") || 4)),
    );
    const capacity = Math.ceil(
      get("tools").offsetHeight + get("offers").offsetHeight + 4 * row,
    );
    // Keep search, comparison controls and at least one item tier accessible.
    return { min: capacity + 115, max: mobile ? 470 : h - 239, reserve };
  });
}
