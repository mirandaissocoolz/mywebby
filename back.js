// The back arrow left of the name on About and Resume (as on /receipt, receipt.js): back to the page
// you came from on this site, else to Home (its href).
document.querySelector(".nav-back")?.addEventListener("click", (e) => {
  let fromHere = false;
  try { fromHere = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch {}
  if (fromHere && history.length > 1) { e.preventDefault(); history.back(); }
});
