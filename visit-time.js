// How long you've spent on Home, About and Resume this visit, for the PAGE / TIME list on your receipt
// (/receipt). Only time with the tab in front counts. Kept for this tab only (sessionStorage
// "pageTime", milliseconds by page): close the tab and it starts from 0 next visit. Sent only when you
// print a receipt, for the receipt wall.

const path = location.pathname.replace(/\/+$/, "").replace(/\.html$/, "");
const page = path === "" || path === "/index" ? "home" : path === "/about" ? "about" : path === "/resume" ? "resume" : null;

// the old running total from before, kept across visits: gone
try { localStorage.removeItem("pageTime"); } catch {}

if (page) {
  let since = document.visibilityState === "visible" ? performance.now() : null;
  const save = () => {
    if (since === null) return;
    const now = performance.now();
    try {
      const t = JSON.parse(sessionStorage.getItem("pageTime")) || {};
      t[page] = (t[page] || 0) + (now - since);
      sessionStorage.setItem("pageTime", JSON.stringify(t));
    } catch {}
    since = now;
  };
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") since = performance.now();
    else { save(); since = null; }
  });
  addEventListener("pagehide", save);
  setInterval(save, 5000);
}
