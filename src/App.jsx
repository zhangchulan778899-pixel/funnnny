import { Fragment, useEffect, useRef, useState } from 'react'
import { Mail, Phone, MapPin, MoveRight, Moon, Sun, X } from 'lucide-react'
import PortfolioDialog from './components/PortfolioDialog'

import content from './portfolio-content.json'

const { works: projects, home, profile, pricing, contact, collaborations, book } = content
const studioTitle = [home.studioName, home.studioSuffix].filter(Boolean).join(' ')

const collaborationCollections = collaborations.collections.map((collection) => ({
  ...collection,
  projects: collection.projects.map(({ gallery, description, viewerSubtitle, ...card }) => ({
    ...card,
    project: Array.isArray(gallery) ? {
      index: card.id, title: card.title, subtitle: viewerSubtitle || card.subtitle,
      year: card.year, image: card.image, description, gallery,
    } : null,
  })),
}))

function DeferredImage({ src, alt, className, rootMargin = '600px 0px', ...props }) {
  const imageRef = useRef(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const image = imageRef.current
    if (!image || !('IntersectionObserver' in window)) {
      setReady(true)
      return undefined
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setReady(true)
      observer.disconnect()
    }, { rootMargin })
    observer.observe(image)
    return () => observer.disconnect()
  }, [rootMargin, src])

  return <img ref={imageRef} className={className} src={ready ? src : undefined} data-src={ready ? undefined : src} alt={alt} decoding="async" {...props} />
}

function CollaborationCarousel({ collection, onOpenProject }) {
  const scrollerRef = useRef(null)

  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return undefined

    let scrollTarget = 0
    let animationFrame = 0
    let isAnimating = false

    const getSegmentWidth = () => {
      const set = scroller.querySelector('.collaboration-loop-set')
      const track = scroller.querySelector('.collaboration-row-track')
      if (!set || !track) return 0
      return set.offsetWidth + (Number.parseFloat(window.getComputedStyle(track).columnGap) || 0)
    }

    const centerLoop = () => {
      const segment = getSegmentWidth()
      if (!segment) return
      scroller.scrollLeft = segment
      scrollTarget = segment
    }
    const frame = window.requestAnimationFrame(centerLoop)
    const resizeObserver = new ResizeObserver(centerLoop)
    resizeObserver.observe(scroller)

    const wrapLoop = () => {
      const segment = getSegmentWidth()
      if (!segment) return

      if (scroller.scrollLeft < segment * .5) {
        scroller.scrollLeft += segment
        scrollTarget += segment
      } else if (scroller.scrollLeft > segment * 1.5) {
        scroller.scrollLeft -= segment
        scrollTarget -= segment
      }
    }

    const animateScroll = () => {
      const distance = scrollTarget - scroller.scrollLeft
      if (Math.abs(distance) < .35) {
        scroller.scrollLeft = scrollTarget
        isAnimating = false
        animationFrame = 0
        return
      }

      scroller.scrollLeft += distance * .16
      wrapLoop()
      animationFrame = window.requestAnimationFrame(animateScroll)
    }

    const handleWheel = (event) => {
      if (event.ctrlKey) return
      const rawDelta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
      if (!rawDelta) return
      event.preventDefault()
      const deltaScale = event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? scroller.clientWidth : 1
      const delta = Math.max(-220, Math.min(220, rawDelta * deltaScale))
      if (!isAnimating) scrollTarget = scroller.scrollLeft
      scrollTarget += delta * 1.05

      if (!isAnimating) {
        isAnimating = true
        animationFrame = window.requestAnimationFrame(animateScroll)
      }
    }

    const handleScroll = () => {
      wrapLoop()
      if (!isAnimating) scrollTarget = scroller.scrollLeft
    }

    scroller.addEventListener('wheel', handleWheel, { passive: false })
    scroller.addEventListener('scroll', handleScroll, { passive: true })
    return () => {
      window.cancelAnimationFrame(frame)
      window.cancelAnimationFrame(animationFrame)
      resizeObserver.disconnect()
      scroller.removeEventListener('wheel', handleWheel)
      scroller.removeEventListener('scroll', handleScroll)
    }
  }, [])

  return (
    <div ref={scrollerRef} className="collaboration-row-loop" aria-label={`${collection.title}项目横向循环展示`}>
      <div className="collaboration-row-track">
        {[true, false, true].map((isClone, setIndex) => (
          <div className="collaboration-loop-set" key={setIndex} aria-hidden={isClone || undefined}>
            {collection.projects.map((item, index) => (
              <article className="collaboration-row-project" key={`${item.id}-${setIndex}`}>
                {item.project ? (
                  <button type="button" tabIndex={isClone ? -1 : undefined} className="collaboration-row-cover" onClick={() => onOpenProject(item.project)} aria-label={`查看${item.title}项目详情`}>
                    <DeferredImage src={item.image} alt={isClone ? '' : item.title} />
                    <span>查看项目 <MoveRight size={14} /></span>
                  </button>
                ) : (
                  <div className="collaboration-row-cover is-placeholder">
                    <DeferredImage src={item.image} alt={isClone ? '' : `${item.title}临时示意图`} />
                    <span>内容待补充</span>
                  </div>
                )}
                <div className="collaboration-row-caption"><span>{collection.num}.{String(index + 1).padStart(2, '0')}</span><strong>{item.title}</strong></div>
                {item.source && <a tabIndex={isClone ? -1 : undefined} className="collaboration-row-source" href={item.source} target="_blank" rel="noreferrer">{item.source.startsWith('https://www.gooood.cn/') ? '临时示意图 · gooood' : '参考图来源'}</a>}
              </article>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

function ContactProjectLoop({ onOpenProject }) {
  const scrollerRef = useRef(null)

  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return undefined

    let scrollTarget = 0
    let animationFrame = 0
    let wheelIdleTimer = 0
    let pointerActive = false
    let focusActive = false
    let resumeAt = 0
    let wheelActive = false
    let lastFrame = performance.now()
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const autoSpeed = .035
    const wheelIdleDelay = 650

    const getSegmentWidth = () => {
      const set = scroller.querySelector('.contact-project-set')
      const track = scroller.querySelector('.contact-project-track')
      if (!set || !track) return 0
      return set.offsetWidth + (Number.parseFloat(window.getComputedStyle(track).columnGap) || 0)
    }

    const centerLoop = () => {
      const segment = getSegmentWidth()
      if (!segment) return
      scroller.scrollLeft = segment
      scrollTarget = segment
    }

    const wrapLoop = () => {
      const segment = getSegmentWidth()
      if (!segment) return
      if (scroller.scrollLeft < segment * .5) {
        scroller.scrollLeft += segment
        scrollTarget += segment
      } else if (scroller.scrollLeft > segment * 1.5) {
        scroller.scrollLeft -= segment
        scrollTarget -= segment
      }
    }

    const animateScroll = (timestamp) => {
      const elapsed = Math.min(40, Math.max(0, timestamp - lastFrame))
      lastFrame = timestamp
      const distance = scrollTarget - scroller.scrollLeft

      if (!document.hidden) {
        if (wheelActive) {
          if (Math.abs(distance) > .25) {
            const easing = 1 - Math.exp(-elapsed * .014)
            scroller.scrollLeft += distance * easing
          } else {
            scroller.scrollLeft = scrollTarget
          }
        } else if (!reduceMotion && !pointerActive && !focusActive && timestamp >= resumeAt) {
          scroller.scrollLeft += autoSpeed * elapsed
          scrollTarget = scroller.scrollLeft
        }

        wrapLoop()
      }

      animationFrame = window.requestAnimationFrame(animateScroll)
    }

    const handleWheel = (event) => {
      if (event.ctrlKey) return
      const rawDelta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
      if (!rawDelta) return
      event.preventDefault()

      if (!wheelActive) scrollTarget = scroller.scrollLeft
      wheelActive = true
      window.clearTimeout(wheelIdleTimer)

      const deltaScale = event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? scroller.clientWidth : 1
      const delta = Math.max(-220, Math.min(220, rawDelta * deltaScale))
      scrollTarget += delta * 1.05

      wheelIdleTimer = window.setTimeout(() => {
        wheelActive = false
        scrollTarget = scroller.scrollLeft
        lastFrame = performance.now()
      }, wheelIdleDelay)
    }

    const handleScroll = () => {
      wrapLoop()
      if (!wheelActive) scrollTarget = scroller.scrollLeft
    }

    const startPointerInteraction = () => {
      pointerActive = true
    }

    const endPointerInteraction = () => {
      pointerActive = false
      resumeAt = performance.now() + 800
    }

    const startFocusInteraction = () => {
      focusActive = true
    }

    const endFocusInteraction = () => {
      focusActive = false
      resumeAt = performance.now() + 800
    }

    const frame = window.requestAnimationFrame(centerLoop)
    animationFrame = window.requestAnimationFrame(animateScroll)
    const resizeObserver = new ResizeObserver(centerLoop)
    resizeObserver.observe(scroller)
    scroller.addEventListener('wheel', handleWheel, { passive: false })
    scroller.addEventListener('scroll', handleScroll, { passive: true })
    scroller.addEventListener('pointerdown', startPointerInteraction)
    scroller.addEventListener('pointerup', endPointerInteraction)
    scroller.addEventListener('pointercancel', endPointerInteraction)
    scroller.addEventListener('focusin', startFocusInteraction)
    scroller.addEventListener('focusout', endFocusInteraction)

    return () => {
      window.cancelAnimationFrame(frame)
      window.cancelAnimationFrame(animationFrame)
      window.clearTimeout(wheelIdleTimer)
      resizeObserver.disconnect()
      scroller.removeEventListener('wheel', handleWheel)
      scroller.removeEventListener('scroll', handleScroll)
      scroller.removeEventListener('pointerdown', startPointerInteraction)
      scroller.removeEventListener('pointerup', endPointerInteraction)
      scroller.removeEventListener('pointercancel', endPointerInteraction)
      scroller.removeEventListener('focusin', startFocusInteraction)
      scroller.removeEventListener('focusout', endFocusInteraction)
    }
  }, [])

  return (
    <div className="contact-project-loop" ref={scrollerRef} aria-label="建筑项目循环画廊">
      <div className="contact-project-track">
        {[true, false, true].map((isDuplicate, setIndex) => (
          <div className="contact-project-set" key={setIndex} aria-hidden={isDuplicate || undefined}>
            {projects.map((project) => (
              <button className="contact-project-card" type="button" key={`${setIndex}-${project.index}`} tabIndex={isDuplicate ? -1 : 0} onClick={() => onOpenProject(project)} aria-label={`查看${project.title}`}>
                <span className="contact-project-image"><DeferredImage src={project.image} alt="" /></span>
                <span className="contact-project-caption"><small>{project.index}</small><strong>{project.title}</strong></span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

function ContactSection({ onOpenProject }) {
  const [copied, setCopied] = useState(false)

  const copyEmail = async () => {
    await navigator.clipboard.writeText(contact.email)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  return (
    <footer className="contact" id="contact">
      <div className="contact-top shell">
        <a className="contact-signature" href="#home"><img src={home.logo} alt="" /><span>{studioTitle}</span></a>
        <span>{contact.tagline}</span>
      </div>
      <div className="contact-stage shell">
        <div className="contact-dialogue">
          <span className="contact-kicker">{contact.kicker}</span>
          <h2>{contact.title}</h2>
          <p className="contact-intro">{contact.intro}</p>
          <div className="contact-actions is-visible">
            {collaborationCollections.map((collection) => <a key={collection.num} href="#collaboration">{collection.title}</a>)}
            {contact.email && <button type="button" className="contact-email" onClick={copyEmail}><span>{copied ? '邮箱已复制' : '联系我：'}<u>{contact.email}</u></span><i aria-hidden="true" /></button>}
          </div>
        </div>
        {contact.qrCodes.some((code) => code.image) && <aside className="contact-qr-panel" aria-label="社交平台二维码联系方式">
          <div className="contact-qr-heading"><span>{contact.qrHeading}</span><small>{contact.qrEnglish}</small></div>
          <div className="contact-qr-grid">
            {contact.qrCodes.filter((code) => code.image).map((code) => (
              <a className="contact-qr-card" key={code.label} href={code.image} target="_blank" rel="noreferrer" aria-label={`查看${code.label}二维码大图`}>
                <img src={code.image} alt={`${home.studioName} ${code.label}二维码`} loading="lazy" decoding="async" />
                <span>{code.label} <small>{code.english}</small></span>
              </a>
            ))}
          </div>
          <p>{contact.qrText}</p>
        </aside>}
      </div>
      <div className="contact-project-heading shell"><span>{contact.showcaseHeading}</span><p>{contact.showcaseHint}</p></div>
      <ContactProjectLoop onOpenProject={onOpenProject} />
      <div className="contact-bottom shell"><span>{contact.signature}</span><span>{contact.location}</span><a href="#home">BACK TO TOP ↑</a></div>
    </footer>
  )
}

function ProjectViewer({ project, onClose }) {
  const viewportRef = useRef(null)
  const dragRef = useRef({ active: false, startX: 0, scrollLeft: 0 })
  const scrollFrameRef = useRef(null)
  const currentIndexRef = useRef(0)
  const wheelLockRef = useRef(false)
  const wheelResetRef = useRef(null)
  const [currentIndex, setCurrentIndex] = useState(0)
  const gallery = project.gallery?.length ? project.gallery : [{ src: project.image, caption: '项目主效果图 · PROJECT VIEW' }]

  const goTo = (nextIndex) => {
    const boundedIndex = Math.max(0, Math.min(gallery.length - 1, nextIndex))
    const viewport = viewportRef.current
    if (viewport) viewport.scrollTo({ left: viewport.clientWidth * boundedIndex, behavior: 'smooth' })
    currentIndexRef.current = boundedIndex
    setCurrentIndex(boundedIndex)
  }

  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return undefined

    const handleWheel = (event) => {
      if (event.target.closest?.('details')) return
      const delta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX
      if (Math.abs(delta) < 8) return
      event.preventDefault()
      if (wheelLockRef.current) return

      const nextIndex = currentIndexRef.current + (delta > 0 ? 1 : -1)
      const boundedIndex = Math.max(0, Math.min(gallery.length - 1, nextIndex))
      if (boundedIndex === currentIndexRef.current) return

      wheelLockRef.current = true
      goTo(boundedIndex)
      wheelResetRef.current = window.setTimeout(() => {
        wheelLockRef.current = false
        wheelResetRef.current = null
      }, 480)
    }

    viewport.addEventListener('wheel', handleWheel, { passive: false })
    return () => {
      viewport.removeEventListener('wheel', handleWheel)
      if (wheelResetRef.current !== null) window.clearTimeout(wheelResetRef.current)
      wheelResetRef.current = null
      wheelLockRef.current = false
    }
  }, [gallery.length])

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
      if (event.key === 'ArrowLeft') goTo(currentIndex - 1)
      if (event.key === 'ArrowRight') goTo(currentIndex + 1)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
      if (scrollFrameRef.current !== null) {
        window.cancelAnimationFrame(scrollFrameRef.current)
        scrollFrameRef.current = null
      }
    }
  }, [currentIndex, onClose])

  const handleScroll = (event) => {
    const viewport = event.currentTarget
    if (scrollFrameRef.current !== null) return
    scrollFrameRef.current = window.requestAnimationFrame(() => {
      scrollFrameRef.current = null
      const nextIndex = Math.round(viewport.scrollLeft / viewport.clientWidth)
      currentIndexRef.current = nextIndex
      setCurrentIndex(nextIndex)
    })
  }

  const startDrag = (event) => {
    if (event.target.closest?.('details')) return
    const viewport = event.currentTarget
    dragRef.current = { active: true, startX: event.clientX, scrollLeft: viewport.scrollLeft }
    viewport.setPointerCapture(event.pointerId)
    viewport.classList.add('is-dragging')
  }

  const moveDrag = (event) => {
    if (!dragRef.current.active) return
    event.currentTarget.scrollLeft = dragRef.current.scrollLeft - (event.clientX - dragRef.current.startX)
  }

  const endDrag = (event) => {
    if (!dragRef.current.active) return
    dragRef.current.active = false
    event.currentTarget.classList.remove('is-dragging')
    goTo(Math.round(event.currentTarget.scrollLeft / event.currentTarget.clientWidth))
  }

  return (
    <section className="project-viewer" role="dialog" aria-modal="true" aria-label={`${project.title}项目详情`}>
      <header className="project-viewer-header">
        <button type="button" className="project-viewer-close" onClick={onClose} aria-label="关闭项目详情"><X size={19} /><span>返回项目</span></button>
        <div className="project-viewer-title"><span>{project.index} / {project.year}</span><strong>{project.title}</strong><small>{project.subtitle}</small></div>
        <div className="project-viewer-controls">
          <span>{String(currentIndex + 1).padStart(2, '0')} / {String(gallery.length).padStart(2, '0')}</span>
          <small>滚轮翻页 · SCROLL</small>
        </div>
      </header>
      <div className="project-viewer-viewport" ref={viewportRef} onScroll={handleScroll} onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}>
        {gallery.map((item, index) => (
          <figure className="project-viewer-slide" key={`${index}-${item.src}`}>
            <img src={item.src} alt={`${project.title}—${item.caption}`} loading={index === 0 ? 'eager' : 'lazy'} decoding="async" fetchPriority={index === 0 ? 'high' : 'low'} draggable="false" />
            <figcaption>
              {index === 0 && project.description ? (
                <div>
                  <span>{item.caption}</span>
                  <details style={{ whiteSpace: 'pre-line', maxHeight: '16vh', overflowY: 'auto', userSelect: 'text' }}>
                    <summary style={{ cursor: 'pointer' }}>项目介绍</summary>
                    {project.description}
                  </details>
                </div>
              ) : <span>{item.caption}</span>}
              <small>滚轮 / 拖动 / 滑动浏览 · SCROLL / DRAG / SWIPE</small>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}

function CollaborationCollection({ collection, onClose, onOpenProject }) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previousOverflow }
  }, [])

  return (
    <section className="collaboration-collection" role="dialog" aria-modal="true" aria-label={`${collection.title}项目列表`}>
      <header className="collection-header">
        <button type="button" className="collection-close" onClick={onClose} aria-label="返回合作展示"><X size={18} /><span>返回合作</span></button>
        <div className="collection-header-title"><span>{collection.num} / COLLABORATION</span><strong>{collection.title}</strong></div>
        <span className="collection-count">{String(collection.projects.length).padStart(2, '0')} PROJECTS</span>
      </header>

      <div className="collection-intro shell">
        <span>{collection.english}</span>
        <div><h2>{collection.title}</h2><p>{collection.description}</p></div>
      </div>

      <div className="collection-grid shell">
        {collection.projects.map((item, index) => (
          <article className={`collection-card ${item.project ? 'is-available' : 'is-placeholder'}`} key={item.id}>
            {item.project ? (
              <button type="button" className="collection-card-image" onClick={() => onOpenProject(item.project)} aria-label={`查看${item.title}项目详情`}>
                <img src={item.image} alt={item.title} loading="lazy" decoding="async" />
                <span>查看详情 <MoveRight size={17} /></span>
              </button>
            ) : (
              <div className="collection-card-placeholder" aria-label={`${item.title}内容待补充`}>
                <strong>{collection.num}.{String(index + 1).padStart(2, '0')}</strong>
                <span>CONTENT TO FOLLOW</span>
              </div>
            )}
            <div className="collection-card-copy">
              <small>{collection.title}</small>
              <h3>{item.title}</h3>
              <p>{item.subtitle}</p>
            </div>
            <footer><time>{item.year}</time><span>{item.project ? '查看项目' : '项目框架'}</span></footer>
          </article>
        ))}
      </div>
    </section>
  )
}

function App() {
  const navFrameRef = useRef(null)
  const [navScrolled, setNavScrolled] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [pricingOpen, setPricingOpen] = useState(false)
  const [activeProject, setActiveProject] = useState(null)
  const [activeCollection, setActiveCollection] = useState(null)
  const [portfolioOpen, setPortfolioOpen] = useState(false)
  const [theme, setTheme] = useState(() => window.localStorage.getItem('funnnny-theme') || 'light')

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    window.localStorage.setItem('funnnny-theme', theme)
  }, [theme])

  const openPortfolio = () => {
    setProfileOpen(false)
    setPricingOpen(false)
    window.scrollTo({ top: 0, behavior: 'instant' })
    window.history.replaceState(null, '', '#home')
    setPortfolioOpen(true)
  }

  useEffect(() => {
    const updateNav = () => {
      if (navFrameRef.current !== null) return
      navFrameRef.current = window.requestAnimationFrame(() => {
        navFrameRef.current = null
        setNavScrolled(window.scrollY >= window.innerHeight - 160)
      })
    }
    updateNav()
    window.addEventListener('scroll', updateNav, { passive: true })
    window.addEventListener('resize', updateNav)
    return () => {
      window.removeEventListener('scroll', updateNav)
      window.removeEventListener('resize', updateNav)
      if (navFrameRef.current !== null) {
        window.cancelAnimationFrame(navFrameRef.current)
        navFrameRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    if (!profileOpen && !pricingOpen) return undefined
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setProfileOpen(false)
        setPricingOpen(false)
      }
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [profileOpen, pricingOpen])

  return (
    <main>
      <section className="hero" id="home">
        <img className="hero-video" src={home.heroImage} alt={home.heroImageAlt} decoding="async" fetchPriority="high" />
        <div className="hero-shade" />
        <header className={`nav shell ${navScrolled ? 'is-scrolled' : ''}`}>
          <a className="brand" href="#home" aria-label={`${studioTitle} 返回首页`}>
            <img className="brand-mark" src={home.logo} alt="" aria-hidden="true" />
            <span className="brand-name">{home.studioName} <b>{home.studioSuffix}</b></span>
          </a>
          <nav aria-label="主导航">
            <a href="#works"><strong>作品</strong><small>WORKS</small></a>
            <a href="#collaboration"><strong>合作</strong><small>COLLABORATION</small></a>
            <a href="#contact"><strong>联系</strong><small>CONTACT</small></a>
            <button type="button" className="nav-portfolio" onClick={openPortfolio} aria-haspopup="dialog" aria-expanded={portfolioOpen} aria-controls="portfolio-dialog"><strong>{book.title}</strong><small>{book.english}</small></button>
          </nav>
          <div className="nav-actions">
            <button type="button" className="nav-portfolio-mobile" onClick={openPortfolio} aria-haspopup="dialog" aria-expanded={portfolioOpen} aria-controls="portfolio-dialog">{book.title}</button>
            <button type="button" className="theme-toggle" onClick={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')} aria-label={theme === 'dark' ? '切换到日间模式' : '切换到夜间模式'} title={theme === 'dark' ? '日间模式' : '夜间模式'}>
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <button type="button" className="nav-pricing" onClick={() => { setPricingOpen((open) => !open); setProfileOpen(false) }} aria-expanded={pricingOpen} aria-controls="pricing-panel"><span className="pricing-dot" aria-hidden="true" />明细 <small>PRICING</small></button>
            <button type="button" className="nav-contact" onClick={() => { setProfileOpen((open) => !open); setPricingOpen(false) }} aria-expanded={profileOpen} aria-controls="profile-panel"><span className="person-dot" />个人介绍 <small>ABOUT</small></button>
          </div>
        </header>
        <aside className={`profile-panel ${profileOpen ? 'is-open' : ''}`} id="profile-panel" role="dialog" aria-label="个人介绍" aria-hidden={!profileOpen}>
          <div className="profile-panel-head"><span>{profile.panelTitle}</span><button type="button" onClick={() => setProfileOpen(false)} aria-label="关闭个人介绍">×</button></div>
          <div className="profile-panel-body">
            {profile.portrait && <div className="profile-panel-portrait"><img src={profileOpen ? profile.portrait : undefined} alt={profile.portraitAlt} decoding="async" /></div>}
            <div className="profile-panel-copy">
              <span>{profile.eyebrow}</span>
              <h2>{profile.titleLines.map((line, index) => <Fragment key={index}>{index > 0 && <br />}{line}</Fragment>)}</h2>
              <p className="profile-lead">{profile.lead}</p>
              <p>{profile.body}</p>
            </div>
          </div>
          <div className="profile-panel-stats">
            {profile.stats.map(({ value, superscript, label }, index) => (
              <div key={index}><strong>{value}{superscript && <sup>{superscript}</sup>}</strong><span>{label}</span></div>
            ))}
          </div>
          <section className="profile-competitions" aria-labelledby="competition-heading">
            <div className="profile-competitions-head">
              <span id="competition-heading">{profile.competitionHeading}</span>
              <small>{profile.competitionRange}</small>
            </div>
            <div className="profile-competition-grid">
              {profile.competitions.map((item, index) => (
                <article key={index}>
                  <time>{item.year}</time>
                  <p>{item.title}</p>
                  <strong>{item.award}</strong>
                </article>
              ))}
            </div>
          </section>
          <div className="profile-panel-contact">
            {contact.phone && <a href={`tel:${contact.phone.replace(/[^0-9+]/g, '')}`}><Phone size={15} />{contact.phone}</a>}
            {contact.email && <a href={`mailto:${contact.email}`}><Mail size={15} />{contact.email}</a>}
            {contact.location && <span><MapPin size={15} />{contact.location}</span>}
          </div>
        </aside>
        <aside className={`profile-panel pricing-panel ${pricingOpen ? 'is-open' : ''}`} id="pricing-panel" role="dialog" aria-label="报价明细" aria-hidden={!pricingOpen}>
          <div className="profile-panel-head"><span>{pricing.panelTitle}</span><button type="button" onClick={() => setPricingOpen(false)} aria-label="关闭报价明细">×</button></div>
          <div className="pricing-intro">
            <span>{pricing.eyebrow}</span>
            <h2>{pricing.title}<em>{pricing.subtitle}</em></h2>
            <p>{pricing.intro}</p>
          </div>
          <div className="pricing-grid">
            {pricing.groups.map(({ number, title, english, featured, rows }, index) => (
              <article key={index} className={featured ? 'pricing-feature' : undefined}>
                <h3><span>{number}</span>{title} <small>{english}</small></h3>
                {rows.map(({ label, price }, row) => <div className="pricing-row" key={row}><span>{label}</span><strong>{price}</strong></div>)}
              </article>
            ))}
          </div>
          <div className="pricing-terms">
            <span>{pricing.termsTitle}</span>
            <ol>
              {pricing.terms.map((term, index) => <li key={index}>{term}</li>)}
            </ol>
          </div>
          {contact.email && <a className="pricing-contact" href={`mailto:${contact.email}`}>{pricing.contactLabel} <MoveRight size={16} /></a>}
        </aside>
        <div className="hero-content shell">
          <div className="hero-center">
            <p className="eyebrow">{home.eyebrow}</p>
            <h1>{home.title}</h1>
            <p className="hero-slogan">{home.slogan}</p>
            <p className="hero-slogan-en">{home.sloganEnglish}</p>
            <div className="hero-identity">
              <strong>{home.identityName}</strong>
              <span>{home.identityEnglish}</span>
              <small>{home.identityEducation}</small>
            </div>
          </div>
        </div>
      </section>

      <section className="works section" id="works">
        <div className="shell section-heading works-heading"><span>{home.worksKicker}</span><h2>{home.worksHeading}</h2></div>
        <div className="project-list shell">
          {projects.map((project) => (
            <article className="project" key={project.index}>
              <div className="project-rail"><div className="project-identity"><strong>{project.index}</strong>{project.logo && <DeferredImage className="project-logo" src={project.logo} alt={`${project.title}项目图标`} />}<h3>{project.title}</h3></div><time>{project.year}</time></div>
              <div className="project-main">
                <button type="button" className="project-image" onClick={() => setActiveProject(project)} aria-label={`查看${project.title}项目详情`}><DeferredImage src={project.image} alt={project.title} /><span className="project-open-cue">查看项目 <MoveRight size={17} /></span></button>
                <div className="project-copy"><p>{project.subtitle}</p></div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {activeCollection && <CollaborationCollection collection={activeCollection} onClose={() => setActiveCollection(null)} onOpenProject={setActiveProject} />}
      {activeProject && <ProjectViewer project={activeProject} onClose={() => setActiveProject(null)} />}

      <section className="strengths collaboration section shell" id="collaboration">
        <div className="section-heading collaboration-heading"><span>{collaborations.kicker}</span><div><h2>{collaborations.title}</h2><p>{collaborations.description}</p></div></div>
        <div className="collaboration-project-rows">
          {collaborationCollections.map((collection) => (
            <section className="collaboration-project-row" key={collection.num}>
              <header className="collaboration-row-heading">
                <div><span>{collection.num} / {collection.english}</span><h3>{collection.title}</h3></div>
                <p>{collection.description}</p>
              </header>
              <CollaborationCarousel collection={collection} onOpenProject={setActiveProject} />
            </section>
          ))}
        </div>
      </section>

      <ContactSection onOpenProject={setActiveProject} />
      {portfolioOpen && <PortfolioDialog book={book} onClose={() => setPortfolioOpen(false)} />}
    </main>
  )
}

export default App
