// How long you've spent on Home, About and Resume, for the PAGE / TIME list on your receipt
// (/receipt). Only time with the tab in front counts. Kept in this browser (localStorage
// "pageTime", milliseconds by page); nothing is sent anywhere.

const path = location.pathname.replace(/\/+$/, "").replace(/\.html$/, "");
const page = path === "" || path === "/index" ? "home" : path === "/about" ? "about" : path === "/resume" ? "resume" : null;

if (page) {
  let since = document.visibilityState === "visible" ? performance.now() : null;
  const save = () => {
    if (since === null) return;
    const now = performance.now();
    try {
      const t = JSON.parse(localStorage.getItem("pageTime")) || {};
      t[page] = (t[page] || 0) + (now - since);
      localStorage.setItem("pageTime", JSON.stringify(t));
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
