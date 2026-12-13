// Lazy video: <video data-src="…"> loads only once it comes within a screen of the window, so videos
// below the fold (Home's experiments) don't download with the page. An autoplay video starts by
// itself once loaded; one inside a closed fold has no size, so it waits until the fold opens.
// Without IntersectionObserver every video simply loads at once.

const videos = [...document.querySelectorAll("video[data-src]")];
const load = (v) => { v.src = v.dataset.src; v.removeAttribute("data-src"); v.load(); };

if (!("IntersectionObserver" in window)) videos.forEach(load);
else {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { io.unobserve(e.target); load(e.target); }
  }, { rootMargin: "100% 0px" });
  videos.forEach((v) => io.observe(v));
}
