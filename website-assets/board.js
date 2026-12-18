const languageMenu = document.querySelector(".language-menu");
document.addEventListener("click", event => {
  if (!languageMenu.contains(event.target)) languageMenu.open = false;
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && languageMenu.open) {
    languageMenu.open = false;
    languageMenu.querySelector("summary").focus();
  }
});

// Each pair has a complete translation, including inflections and local word order.
const board = document.querySelector(".demo");
const output = board.querySelector("output");
const empty = output.textContent;
const choices = [...board.querySelectorAll("[data-group]")];
const messages = JSON.parse(board.dataset.messages);
const selected = [null, null];
function updateMessage() {
  const [question, object] = selected;
  output.textContent = question && object
    ? messages[question.dataset.index][object.dataset.index]
    : (question || object)?.textContent || empty;
  for (const button of choices) {
    button.setAttribute("aria-pressed", String(selected.includes(button)));
  }
}
for (const button of choices) {
  button.addEventListener("click", () => {
    selected[button.dataset.group] = button;
    updateMessage();
  });
}
board.querySelector(".clear").addEventListener("click", () => {
  selected.fill(null);
  updateMessage();
});

const example = document.querySelector("#ways .tablet");
const screenImage = example.querySelector("img");
const caption = document.querySelector("#caption");
const modes = document.querySelectorAll(".modes button");
for (const mode of modes) {
  mode.addEventListener("click", () => {
    for (const other of modes) other.setAttribute("aria-pressed", String(other === mode));
    screenImage.src = mode.dataset.src;
    screenImage.alt = mode.dataset.caption;
    example.classList.toggle("portrait", mode.hasAttribute("data-portrait"));
    example.setAttribute("aria-label", example.dataset.zoom + " · " + mode.textContent);
    caption.textContent = mode.dataset.caption;
  });
}

const viewer = document.querySelector("dialog");
for (const tablet of document.querySelectorAll(".tablet")) {
  tablet.addEventListener("click", () => {
    const enlarged = tablet.querySelector("img").cloneNode();
    enlarged.loading = "eager";
    viewer.querySelector("img").replaceWith(enlarged);
    viewer.setAttribute("aria-label", tablet.getAttribute("aria-label"));
    viewer.showModal();
  });
}
viewer.addEventListener("click", event => {
  if (event.target === viewer || event.target.closest("button")) viewer.close();
});
