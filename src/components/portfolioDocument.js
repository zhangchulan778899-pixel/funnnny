import bookHtml from '../../public/portfolio-book/index.html?raw'
import bookCss from '../../public/portfolio-book/styles.css?raw'
import bookRuntime from '../../public/portfolio-book/flipbook.js?raw'
import pageFlipLibrary from '../../public/portfolio-book/vendor/page-flip.browser.js?raw'

const inlineScript = (code) => `<script>${code.replace(/<\/script/gi, '<\\/script')}</script>`

// Localize only the original book's interface. Keep all page images and the
// page-turn engine identical in both languages.
function englishBook(html) {
  return html
    .replace('lang="zh-CN"', 'lang="en"')
    .replace('范钦威 · 建筑作品集', 'Qinwei Fan · Architecture Portfolio')
    .replace(/(\d+) 页 · 原版作品集/, 'Original portfolio · $1 pages')
    .replace('建筑作品集翻页画册', 'Architecture portfolio')
    .replace(/作品集第 (\d+) 页/g, 'Portfolio page $1')
    .replace(/建筑作品集原版第 (\d+) 页/g, 'Original architecture portfolio, page $1')
    .replace('空白封底', 'Blank back cover')
    .replace('翻页操作', 'Page navigation')
    .replace('上一页', 'Previous page')
    .replace('下一页', 'Next page')
    .replace('拖动页角 / 点击箭头 / 触摸滑动 / 键盘左右键', 'Drag a corner, swipe, click an arrow, or press ← / →.')
}

// Bundle the complete book document with the app so opening the modal never
// navigates a child frame to a separate HTML endpoint or authentication page.
export function portfolioDocument(origin, lang = 'zh') {
  const base = new URL('/portfolio-book/', origin).href
  const html = lang === 'en' ? englishBook(bookHtml) : bookHtml
  return html
    .replace('<head>', `<head><base href="${base}">`)
    .replace('<link rel="stylesheet" href="styles.css">', () => `<style>${bookCss}</style>`)
    .replace('<script src="vendor/page-flip.browser.js"></script>', () => inlineScript(pageFlipLibrary))
    .replace('<script src="flipbook.js"></script>', () => inlineScript(bookRuntime))
    .replaceAll('window.location.origin', 'new URL(document.baseURI).origin')
}
