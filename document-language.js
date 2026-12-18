const picker = document.getElementById("document-language");
const label = document.querySelector('label[for="document-language"]');
const articles = [...document.querySelectorAll("#document-content > article")];

function showLanguage() {
  const selected = articles.find(article => article.id === location.hash.slice(1)) ?? articles[0];
  for (const article of articles) article.hidden = article !== selected;
  picker.value = selected.id;
  document.documentElement.lang = selected.lang;
  document.documentElement.dir = selected.dir || "ltr";
  document.title = "My Little Voice · " + selected.querySelector("h1").textContent;
  label.lang = selected.lang;
  label.textContent = picker.selectedOptions[0].dataset.label + " (" + articles.length + ")";
}

picker.addEventListener("change", () => {
  const fragment = "#" + picker.value;
  if (location.hash !== fragment) history.pushState(null, "", fragment);
  showLanguage();
});

window.addEventListener("hashchange", showLanguage);
window.addEventListener("pageshow", showLanguage);
showLanguage();
picker.closest(".language-picker").hidden = false;
