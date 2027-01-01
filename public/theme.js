// Runs before the page is drawn, so that a chosen theme does not flash the other one first.
try {
  const chosen = localStorage.getItem("theme");
  if (chosen === "light" || chosen === "dark") document.documentElement.dataset.theme = chosen;
} catch { /* no storage here: the theme of the system stays */ }
