// Header: the shooting star switches the glimmer cursor on and off (glimmer-cursor.js). The
// speaker's mute toggle lives in sfx.js. The site is dark only.

import "./glimmer-cursor.js";

// Highlighting text: the hand-drawn underlines (svg.ul, on Home and About) aren't text, so the
// browser's highlight skips them. When any of the text a line belongs to is highlighted, the line
// turns black like the text and gets the same green highlight behind it (styles.css, .is-selected).
{
  const lines = [...document.querySelectorAll("svg.ul")];
  if (lines.length) {
    let queued = false;
    document.addEventListener("selectionchange", () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        const sel = getSelection();
        const any = sel && sel.rangeCount && !sel.isCollapsed;
        for (const ul of lines) {
          const host = ul.parentElement;
          ul.classList.toggle("is-selected", !!any && [...host.childNodes].some((n) => n !== ul && n.textContent.trim() && sel.containsNode(n, true)));
        }
      });
    });
  }
}
