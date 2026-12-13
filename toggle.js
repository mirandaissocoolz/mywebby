// Notion-style toggles: each award on About (one open at a time). Clicking the caret (or the
// title) flips aria-expanded; CSS turns the caret and folds the content open or shut (.fold). While
// a fold is shut it is inert, so its contents can't be tabbed into or read out.

function setOpen(btn, open) {
  const fold = document.getElementById(btn.getAttribute("aria-controls"));
  if (!fold) return;
  btn.setAttribute("aria-expanded", String(open));
  fold.inert = !open;
}

for (const btn of document.querySelectorAll(".award-row")) {
  btn.addEventListener("click", () => {
    const open = btn.getAttribute("aria-expanded") !== "true";
    // awards: only one open at a time, so opening one closes whichever was open
    if (open && btn.matches(".award-row")) {
      for (const other of document.querySelectorAll('.award-row[aria-expanded="true"]')) if (other !== btn) setOpen(other, false);
    }
    setOpen(btn, open);
  });
}

