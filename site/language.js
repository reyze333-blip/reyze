const key = 'reyze.portfolio.language'
const buttons = document.querySelectorAll('.language button')

// Keep the original Russian copy in the HTML, including its accessible labels.
const translations = []
for (const [attribute, property] of [
  ['data-en', 'textContent'],
  ['data-en-label', 'ariaLabel'],
  ['data-en-content', 'content']
]) {
  for (const node of document.querySelectorAll('[' + attribute + ']')) {
    translations.push({node, property, ru: node[property], en: node.getAttribute(attribute)})
  }
}

export function localize(ru, en) {
  return document.documentElement.lang === 'en' ? en : ru
}

function selectLanguage(lang) {
  if (lang === document.documentElement.lang) return
  document.documentElement.lang = lang
  for (const translation of translations) {
    translation.node[translation.property] = translation[lang]
  }
  for (const button of buttons) {
    button.setAttribute('aria-pressed', String(button.lang === lang))
  }
  document.dispatchEvent(new Event('reyze:language'))
}

let saved
try { saved = localStorage.getItem(key) } catch { /* Storage is optional. */ }
if (saved === 'en') selectLanguage('en')

for (const button of buttons) {
  button.addEventListener('click', () => {
    selectLanguage(button.lang)
    try { localStorage.setItem(key, button.lang) } catch { /* Keep the in-page selection. */ }
  })
}
