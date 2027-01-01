// The button copies the laws. Where the browser refuses, the same text opens below it, selected, to be taken by hand.
const box = document.querySelector(".take");
const text = box.querySelector("pre");
const label = box.querySelector("summary").textContent;
const copy = Object.assign(document.createElement("button"), { type: "button", textContent: label });
const heard = Object.assign(document.createElement("span"), { className: "heard" });
heard.setAttribute("role", "status");
box.before(copy, heard);
box.hidden = true;
let timer;
copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(text.textContent);
    copy.textContent = heard.textContent = box.dataset.copied;
    clearTimeout(timer);
    timer = setTimeout(() => { copy.textContent = label; heard.textContent = ""; }, 2500);
  } catch {
    box.hidden = false;
    box.open = true;
    copy.remove();
    box.querySelector("summary").focus();
    getSelection().selectAllChildren(text);
  }
});

const languages = document.querySelector(".languages");
addEventListener("click", (event) => { if (!languages.contains(event.target)) languages.open = false; });
addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !languages.open) return;
  languages.open = false;
  languages.querySelector("summary").focus();
});

// Without a choice the page follows the system. A choice is kept in this browser and sent nowhere.
const theme = document.querySelector(".theme");
theme.hidden = false;
theme.addEventListener("click", () => {
  const root = document.documentElement;
  const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  root.dataset.theme = dark ? "light" : "dark";
  try { localStorage.setItem("theme", root.dataset.theme); } catch { /* it holds until the page is closed */ }
});
