"use strict";
const one = (selector) => document.querySelector(selector);
const all = (selector) => document.querySelectorAll(selector);

// Navigation and theme (same behaviour as the landing page)
const nav = one("#primary");
const navButton = one("#nav-toggle");
function menu(open) {
  nav.classList.toggle("open", open);
  navButton.setAttribute("aria-expanded", open);
  navButton.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
}
navButton.addEventListener("click", () => {
  const opening = !nav.classList.contains("open");
  menu(opening);
  if (opening) nav.querySelector("a").focus({ preventScroll: true });
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && nav.classList.contains("open")) {
    menu(false);
    navButton.focus();
  }
});
for (const type of ["pointerdown", "focusin"]) {
  document.addEventListener(type, (event) => {
    if (nav.classList.contains("open") && !nav.contains(event.target) && !navButton.contains(event.target)) menu(false);
  });
}
matchMedia("(max-width: 890px)").addEventListener("change", () => menu(false));
one("#theme").addEventListener("click", (event) => {
  const root = document.documentElement;
  const dark = root.dataset.theme !== "dark";
  root.dataset.theme = dark ? "dark" : "light";
  event.currentTarget.setAttribute("aria-label", dark ? "Use light theme" : "Use dark theme");
  one('meta[name="theme-color"]').content = dark ? "#171817" : "#fdfcf9";
});
