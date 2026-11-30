// Footer email: hovering shows "Copy email" (styles.css); clicking copies the address and it reads
// "Copied!" for a couple of seconds. If copying is blocked, it opens the mail app.
// The unicorn's sparkle lives in footer-unicorn.js.

import "./footer-unicorn.js";

const btn = document.querySelector(".footer-email");
const status = document.getElementById("footer-email-status");

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch {
    const ta = Object.assign(document.createElement("textarea"), { value: text });
    ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;opacity:0";
    document.body.append(ta); ta.select();
    const ok = document.execCommand("copy"); ta.remove(); return ok;
  }
}

let timer = 0;
btn?.addEventListener("click", async () => {
  const email = btn.dataset.email;
  if (!(await copyText(email))) { location.href = `mailto:${email}`; return; }
  btn.classList.add("is-copied");
  status.textContent = "";
  status.textContent = "Email copied";
  clearTimeout(timer);
  timer = setTimeout(() => btn.classList.remove("is-copied"), 2000);
});
