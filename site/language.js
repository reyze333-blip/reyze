const key = 'reyze.portfolio.language'
const toggle = document.querySelector('.language')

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
  toggle.setAttribute('aria-checked', String(lang === 'en'))
  document.dispatchEvent(new Event('reyze:language'))
}

let saved
try { saved = localStorage.getItem(key) } catch { /* Storage is optional. */ }
if (saved === 'en') selectLanguage('en')

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let timer
let animations = []
toggle.addEventListener('click', () => {
  const lang = toggle.getAttribute('aria-checked') === 'true' ? 'ru' : 'en'
  toggle.setAttribute('aria-checked', String(lang === 'en'))
  try { localStorage.setItem(key, lang) } catch { /* Keep the in-page selection. */ }

  clearTimeout(timer)
  for (const animation of animations) animation.cancel()
  animations = []
  if (reduced.matches || !toggle.animate || lang === document.documentElement.lang) {
    selectLanguage(lang)
    return
  }

  const visible = Array.from(document.querySelectorAll('body [data-en]')).filter(node => {
    const rect = node.getBoundingClientRect()
    return rect.bottom > 0 && rect.top < innerHeight && rect.width
  })
  const clear = { opacity: 1, filter: 'blur(0px)' }
  const soft = { opacity: 0, filter: 'blur(4px)' }
  const fade = (frames, duration, easing) => visible.map(node =>
    node.animate(frames, { duration, easing, fill: 'forwards' }))
  animations = fade([clear, soft], 145, 'ease-in')
  timer = setTimeout(() => {
    for (const animation of animations) animation.cancel()
    selectLanguage(lang)
    animations = fade([soft, clear], 320, 'cubic-bezier(.22,1,.36,1)')
    for (const animation of animations) animation.onfinish = () => animation.cancel()
  }, 150)
})
