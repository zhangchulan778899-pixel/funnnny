import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpRight, ArrowLeft, Maximize2, Minus, Plus, X } from 'lucide-react'
import { LanguageToggle, useLocale } from '../language'
import thumbnails from '../sleeve-images.json'
import './DrawingArchive.css'

const number = value => String(value).padStart(2, '0')
const wrap = (index, count) => (index % count + count) % count

function Sleeve({ image, serial, title, studio, offset, onClick, label }) {
  const { t } = useLocale()
  const active = offset === 0
  return (
    <button type="button" className="da-sleeve" tabIndex={active ? 0 : -1} onClick={onClick} aria-label={label}>
      <span className="da-paper">
        <span className="da-imprint"><b>{studio}</b><span>DRAWING SERIES &nbsp; / &nbsp; {serial}</span></span>
        <span className="da-print"><img src={thumbnails[image.src] || image.src} className={image.src?.startsWith('/portfolio-book/') ? 'book-page' : undefined} alt={active ? image.caption : ''} draggable="false" decoding="async" loading="eager" /></span>
        <span className="da-base"><b>{title}</b><i aria-hidden="true" /></span>
      </span>
      {active && <span className="da-expand"><Maximize2 size={15}/> {t('查看原图','Full image')}</span>}
    </button>
  )
}

export function Viewer({ category, categoryIndex, initialFolder, studio, logo, onClose, onSelect }) {
  const { t, en } = useLocale()
  const projects = !!category.projects
  const dialog = useRef(null)
  const [folderIndex, setFolder] = useState(initialFolder)
  const [cursor, setCursor] = useState(0)
  const [zoom, setZoom] = useState(0)
  const wheel = useRef(0)
  const touch = useRef(null)
  const selected = useRef(null)
  const folder = category.folders[folderIndex]
  const gallery = folder?.gallery || []
  const count = gallery.length
  const index = count ? wrap(cursor, count) : 0
  const current = gallery[index]
  const visible = Math.min(11, count)
  const offsets = Array.from({ length: visible }, (_, i) => i - Math.floor((visible - 1) / 2))
  const prefix = category.id === 'works' ? '01' : '02.' + category.num
  const serial = n => [projects ? prefix : number(categoryIndex+1), number(folderIndex+1), number(n+1)].join('.')
  const move = delta => {
    if (count < 2) return
    setCursor(value => value + delta)
  }
  const select = i => {
    setFolder(i)
    setCursor(0)
    onSelect?.(i)
  }
  const back = () => {
    if (zoom) {
      setZoom(0)
      requestAnimationFrame(() => dialog.current?.querySelector('.is-center button')?.focus({ preventScroll: true }))
    } else onClose()
  }
  useEffect(() => {
    const element = dialog.current
    const previous = document.body.style.overflow
    const trigger = document.activeElement
    element.showModal()
    element.focus({preventScroll:true})
    document.body.style.overflow = 'hidden'
    return () => {
      element.close()
      document.body.style.overflow = previous
      trigger?.focus({ preventScroll: true })
    }
  }, [])
  useEffect(() => {
    const button = selected.current
    if (!button) return
    const list = button.parentElement
    list.scrollTop = button.offsetTop - (list.clientHeight - button.offsetHeight) / 2
  }, [folderIndex])
  useEffect(() => {
    if (zoom) dialog.current.querySelector('.da-zoom-back')?.focus({ preventScroll: true })
  }, [!!zoom])
  const keyDown = e => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.target.tagName === 'SELECT') return
    if (['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'].includes(e.key)) {
      e.preventDefault()
      move(['ArrowDown', 'ArrowRight'].includes(e.key) ? 1 : -1)
    }
  }
  function handleWheel(e) {
    if (e.ctrlKey || zoom || e.target.closest('.da-info, .da-entries')) return
    const delta = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX
    const now = performance.now()
    if (!delta || (e.deltaMode === 0 && Math.abs(delta) < 6) || now - wheel.current < 410) return
    wheel.current = now
    move(Math.sign(delta))
  }
  function swipe(e) {
    if (!touch.current) return
    const dx = touch.current.x - e.changedTouches[0].clientX
    const dy = touch.current.y - e.changedTouches[0].clientY
    touch.current = null
    const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy
    if (Math.abs(delta) > 34) move(Math.sign(delta))
  }
  const sleeve = offset => {
    const n = wrap(index + offset, count)
    const active = offset === 0
    const depth = Math.abs(offset)
    // Keep each sheet mounted as it moves between the two stacks and the centre.
    return (
      <div key={folderIndex + ':' + (cursor + offset)} style={{'--rank': depth - 1, zIndex: active ? 24 : 10 + offset}}
        className={'da-position ' + (active ? 'is-center' : offset < 0 ? 'is-before' : 'is-after')}>
        <Sleeve studio={studio} image={gallery[n]} serial={serial(n)} title={folder.title} offset={offset}
          onClick={() => active ? setZoom(1) : move(offset)}
          label={active ? t('查看原图 ','Full image ') + (current.caption || folder.title) : t('翻到第 ' + (n + 1) + ' 张', 'Show image ' + (n + 1))} />
      </div>
    )
  }
  const controls = (
    <div className="da-controls">
      <button type="button" disabled={count < 2} aria-label={t('上一张','Previous image')} onClick={() => move(-1)}><ArrowUp size={18} /></button>
      <span>{number(count ? index + 1 : 0)} <i>/</i> {number(count)}</span>
      <button type="button" disabled={count < 2} aria-label={t('下一张','Next image')} onClick={() => move(1)}><ArrowDown size={18} /></button>
    </div>
  )
  return (
    <dialog ref={dialog} className={projects ? 'da-modal da-project-viewer' : 'da-modal'} aria-label={category.title}
      onCancel={e => { e.preventDefault(); back() }} onKeyDown={keyDown} onWheel={handleWheel}>
      <div className="da-layout" inert={zoom > 0}>
        <div className="da-brand"><img src={logo} alt="" />{studio}</div>
        <div className="da-actions"><LanguageToggle/><button type="button" className="da-exit" onClick={back}>{t('返回目录','Back')}<X size={18} /></button></div>
        <section className="da-info">
          <span className="da-kicker">{projects ? category.kicker : '03.'+number(categoryIndex+1)+'　/　'+(en?'Drawing Series':category.english)}</span>
          <h2>{category.title}</h2>
          <div className="da-intro" key={folderIndex} aria-live="polite">
            <h3>{folder?.title}</h3>
            <p>{projects ? [folder.year !== '—' && folder.year,folder.viewerSubtitle || folder.subtitle].filter(Boolean).join(' · ') : folder?.description}</p>
            {projects && folder.description && <details className="da-description"><summary>{t('项目介绍','Project description')}</summary><p>{folder.description}</p></details>}
            {folder?.source && <a className="da-source" href={folder.source} target="_blank" rel="noreferrer">{t('参考图来源','Image source')} ↗</a>}
            {current && <div className="da-caption"><span>FIG. {number(index + 1)}</span>{current.caption || folder.title}</div>}
          </div>
          {controls}
        </section>
        <div className="da-stage" onTouchStart={e => { touch.current = e.touches.length === 1 ? { x:e.touches[0].clientX, y:e.touches[0].clientY } : null }}
          onTouchEnd={swipe} onTouchCancel={() => { touch.current = null }}>
          {current ? offsets.map(sleeve) : <p>{t('暂无图纸','No drawings yet')}</p>}
        </div>
        <aside className="da-directory">
          <div className="da-toc"><span>{projects ? t('项目目录　/　INDEX','Project index') : t('子目录　/　INDEX','Index')}</span><span>{number(category.folders.length)}</span></div>
          <div className="da-entries">
            {category.folders.map((item, i) => (
              <button type="button" key={i} ref={folderIndex === i ? selected : null}
                aria-current={folderIndex === i ? 'true' : undefined} onClick={() => select(i)}>
                <small>{number(i + 1)}</small><span>{item.title}</span><i />
              </button>
            ))}
          </div>
          <select aria-label={projects ? t('切换项目','Select project') : t('切换子目录','Select folder')} value={folderIndex} onChange={e => select(Number(e.target.value))}>
            {category.folders.map((item,i) => <option key={i} value={i}>{number(i+1)}　{item.title}</option>)}
          </select>
        </aside>
        <div className="da-folio" aria-hidden="true">{number(count ? index + 1 : 0)}<sup> / {number(count)}</sup></div>
        <span className="da-hint">{t('滚轮翻图　·　点击查看原图','Scroll to browse · Click for full image')}</span>
      </div>
      {!!zoom && current && <section className="da-lightbox" aria-label={t('查看完整图纸','Full image')}>
        <header>
          <button type="button" className="da-zoom-back" onClick={back}><ArrowLeft size={16}/> {t('返回封套','Back')}</button>
          <span>{current.caption || folder.title}</span>
          <button type="button" onClick={onClose} aria-label={t('关闭图纸','Close viewer')}><X size={21}/></button>
        </header>
        <div key={index} className="da-zoom-image">
          <img alt={current.caption || folder.title} src={current.src}
            style={{width: zoom*100+'%', height: zoom*100+'%', cursor: zoom === 1 ? 'zoom-in' : 'zoom-out'}}
            onClick={() => setZoom(zoom === 1 ? 2 : 1)} />
        </div>
        <footer>{controls}<div className="da-controls">
          <button type="button" aria-label={t('缩小','Zoom out')} disabled={zoom<=1} onClick={() => setZoom(zoom-.5)}><Minus size={16}/></button>
          <button type="button" className="da-reset" aria-label={t('还原比例','Reset zoom')} onClick={() => setZoom(1)}>{zoom*100}%</button>
          <button type="button" aria-label={t('放大','Zoom in')} disabled={zoom>=4} onClick={() => setZoom(zoom+.5)}><Plus size={16}/></button>
        </div></footer>
      </section>}
    </dialog>
  )
}

export default function DrawingArchive({ library, studio, logo }) {
  const { t, en } = useLocale()
  const [active, setActive] = useState(null)
  const section = useRef(null)
  useEffect(() => {
    function navigate() {
      const match = location.hash.match(/^#drawings(?:\/(\d+)(?:\/(\d+))?)?$/)
      if (!match) return setActive(null)
      section.current.scrollIntoView({behavior:'instant', block:'start'})
      const category = Number(match[1]) - 1
      const folder = Number(match[2]) - 1
      const entry = library.categories[category]
      setActive(entry ? { category, folder: entry.folders[folder] ? folder : 0 } : null)
    }
    navigate()
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [library.categories.length])
  return (
    <section className="collaboration-project-row da-section" ref={section} id="drawings">
      <header className="collaboration-row-heading">
        <div><span>03 / {en ? 'DRAWINGS' : library.english}</span><h3>{library.title}</h3></div>
        <p>{library.description}</p>
      </header>
      <div className="da-covers">
        {library.categories.map((category, i) =>
          <a key={i} className="da-card" href={'#drawings/'+(i+1)+'/1'} aria-haspopup="dialog">
            <span className="da-cover"><img src={thumbnails[category.cover] || category.cover || undefined} data-cover={category.cover.startsWith('/') ? category.cover : ''} alt="" loading="lazy" decoding="async" /></span>
            <span className="da-label"><small>03.{number(i + 1)}</small><strong>{category.title}</strong><ArrowUpRight size={17} /></span>
            <span className="da-sub">{!en && <span>{category.english} <i>/</i> </span>}{number(category.folders.length)} {t('个子目录', category.folders.length === 1 ? 'folder' : 'folders')}</span>
          </a>
        )}
      </div>
      {active && <Viewer key={active.category + '-' + active.folder} category={library.categories[active.category]}
        categoryIndex={active.category} initialFolder={active.folder} studio={studio} logo={logo}
        onClose={() => { history.replaceState(null, '', '#drawings'); setActive(null) }}
        onSelect={i => history.replaceState(null, '', '#drawings/'+(active.category+1)+'/'+(i+1))} />}
    </section>
  )
}
