import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Mail, Phone, MapPin, MoveRight, Moon, Sun } from 'lucide-react'
import PortfolioDialog from './components/PortfolioDialog'
import DrawingArchive, { Viewer } from './components/DrawingArchive'
import { LanguageToggle, LocaleProvider, useLocale } from './language'
import './english.css'

import content from './portfolio-content.json'
import thumbnails from './sleeve-images.json'

const studioTitle = [content.home.studioName, content.home.studioSuffix].filter(Boolean).join(' ')
const translations = Object.fromEntries((content.translations?.entries || []).map(({source, english}) => [source, english]))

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
  const { t } = useLocale()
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
    <div ref={scrollerRef} className="collaboration-row-loop" aria-label={collection.title + t('项目横向循环展示', ' project gallery')}>
      <div className="collaboration-row-track" style={{'--columns': Math.max(4, collection.projects.length)}}>
        {[true, false, true].map((isClone, setIndex) => (
          <div className="collaboration-loop-set" key={setIndex} aria-hidden={isClone || undefined}>
            {collection.projects.map((item, index) => (
              <article className="collaboration-row-project" key={item.id}>
                <button type="button" tabIndex={isClone ? -1 : undefined} aria-haspopup="dialog"
                  className={'collaboration-row-cover' + (item.gallery ? '' : ' is-placeholder')}
                  onClick={() => onOpenProject(index)} aria-label={t('查看', 'View ') + item.title}>
                  <DeferredImage src={thumbnails[item.image] || item.image} alt={isClone ? '' : item.title} />
                  {item.gallery ? <span>{t('查看项目', 'View project')} <MoveRight size={14} /></span>
                    : <span>{t('内容待补充', 'Coming soon')}</span>}
                </button>
                <div className="collaboration-row-caption"><span>{collection.num}.{String(index + 1).padStart(2, '0')}</span><strong>{item.title}</strong></div>
                {item.source && <a tabIndex={isClone ? -1 : undefined} className="collaboration-row-source" href={item.source} target="_blank" rel="noreferrer">
                  {item.source.startsWith('https://www.gooood.cn/') ? t('临时示意图 · gooood', 'Reference image · gooood') : t('参考图来源', 'Image source')}
                </a>}
              </article>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

function ContactProjectLoop({ onOpenProject, projects }) {
  const { t } = useLocale()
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
    <div className="contact-project-loop" ref={scrollerRef} aria-label={t('建筑项目循环画廊', 'Architecture project gallery')}>
      <div className="contact-project-track">
        {[true, false, true].map((isDuplicate, setIndex) => (
          <div className="contact-project-set" key={setIndex} aria-hidden={isDuplicate || undefined}>
            {projects.map((project) => (
              <button className="contact-project-card" type="button" key={`${setIndex}-${project.index}`} tabIndex={isDuplicate ? -1 : 0} onClick={() => onOpenProject(project)} aria-label={t('查看', 'View ') + project.title}>
                <span className="contact-project-image"><DeferredImage src={thumbnails[project.image] || project.image} alt="" /></span>
                <span className="contact-project-caption"><small>{project.index}</small><strong>{project.title}</strong></span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

function ContactSection({ onOpenProject, data }) {
  const { t, en } = useLocale()
  const { home, contact, drawings, collaborations, works } = data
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
            {collaborations.collections.map((collection) => <a key={collection.num} href={'#collection-' + collection.num}>{collection.title}</a>)}
            <a href="#drawings">{drawings.title}</a>
            {contact.email && <button type="button" className="contact-email" onClick={copyEmail}><span>{copied ? t('邮箱已复制', 'Copied · ') : t('联系我：', 'Email · ')}<u>{contact.email}</u></span><i aria-hidden="true" /></button>}
          </div>
        </div>
        {contact.qrCodes.some((code) => code.image) && <aside className="contact-qr-panel" aria-label={t('社交平台二维码联系方式', 'Social media QR codes')}>
          <div className="contact-qr-heading"><span>{contact.qrHeading}</span>{!en && <small>{contact.qrEnglish}</small>}</div>
          <div className="contact-qr-grid">
            {contact.qrCodes.filter((code) => code.image).map((code) => (
              <a className="contact-qr-card" key={code.label} href={code.image} target="_blank" rel="noreferrer" aria-label={t('查看' + code.label + '二维码大图', 'Open ' + code.label + ' QR code')}>
                <img src={code.image} alt={home.studioName + ' ' + code.label + t('二维码', ' QR code')} loading="lazy" decoding="async" />
                <span>{code.label} {!en && <small>{code.english}</small>}</span>
              </a>
            ))}
          </div>
          <p>{contact.qrText}</p>
        </aside>}
      </div>
      <div className="contact-project-heading shell"><span>{contact.showcaseHeading}</span><p>{contact.showcaseHint}</p></div>
      <ContactProjectLoop projects={works} onOpenProject={onOpenProject} />
      <div className="contact-bottom shell"><span>{contact.signature}</span><span>{contact.location}</span><a href="#home">BACK TO TOP ↑</a></div>
    </footer>
  )
}

function Portfolio({ drawings, source }) {
  const { t, en, lang, localize } = useLocale()
  const data = useMemo(() => localize({ ...source, drawings }), [source, drawings, localize])
  const { works: projects, home, profile, pricing, contact, collaborations, book } = data
  const groups = useMemo(() => [
    { id: 'works', kicker: home.worksKicker, title: home.worksHeading, projects },
    ...collaborations.collections.map(group => ({
      ...group, id: 'collection-' + group.num,
      kicker: group.num + ' / ' + (en ? 'COLLABORATION' : group.english),
    })),
  ].map(group => ({
    ...group,
    folders: group.projects.map(project => ({
      ...project,
      gallery: project.gallery?.length ? project.gallery : [{src:project.image, caption:project.subtitle}],
    })),
  })), [data, en])
  const [open, setOpen] = useState(null)
  const openProject = (id, index) => setOpen({id, index})
  const currentGroup = groups.find(group => group.id === open?.id)
  useEffect(() => {
    if (/^#(works|contact|collaboration|collection-[\w.-]+)$/.test(location.hash)) {
      document.getElementById(location.hash.slice(1))?.scrollIntoView({behavior:'instant'})
    }
  }, [])
  const navFrameRef = useRef(null)
  const [navScrolled, setNavScrolled] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [pricingOpen, setPricingOpen] = useState(false)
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
          <a className="brand" href="#home" aria-label={studioTitle + t(' 返回首页', ' home')}>
            <img className="brand-mark" src={home.logo} alt="" aria-hidden="true" />
            <span className="brand-name">{home.studioName} <b>{home.studioSuffix}</b></span>
          </a>
          <nav aria-label={t('主导航','Main navigation')}>
            <a href="#works"><strong>{t('作品', 'Works')}</strong>{!en && <small>WORKS</small>}</a>
            <a href="#collaboration"><strong>{t('合作', 'Collaboration')}</strong>{!en && <small>COLLABORATION</small>}</a>
            <a href="#contact"><strong>{t('联系', 'Contact')}</strong>{!en && <small>CONTACT</small>}</a>
            <button type="button" className="nav-portfolio" onClick={openPortfolio} aria-haspopup="dialog" aria-expanded={portfolioOpen} aria-controls="portfolio-dialog"><strong>{book.title}</strong>{!en && <small>{book.english}</small>}</button>
          </nav>
          <div className="nav-actions">
            <button type="button" className="nav-portfolio-mobile" onClick={openPortfolio} aria-haspopup="dialog" aria-expanded={portfolioOpen} aria-controls="portfolio-dialog">{book.title}</button>
            <LanguageToggle />
            <button type="button" className="theme-toggle" onClick={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')} aria-label={theme === 'dark' ? t('切换到日间模式','Light mode') : t('切换到夜间模式','Dark mode')} title={theme === 'dark' ? t('日间模式','Light mode') : t('夜间模式','Dark mode')}>
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <button type="button" className="nav-pricing" onClick={() => { setPricingOpen((open) => !open); setProfileOpen(false) }} aria-expanded={pricingOpen} aria-controls="pricing-panel"><span className="pricing-dot" aria-hidden="true" />{t('明细','Pricing')} {!en && <small>PRICING</small>}</button>
            <button type="button" className="nav-contact" onClick={() => { setProfileOpen((open) => !open); setPricingOpen(false) }} aria-expanded={profileOpen} aria-controls="profile-panel"><span className="person-dot" />{t('个人介绍','About')} {!en && <small>ABOUT</small>}</button>
          </div>
        </header>
        <aside className={`profile-panel ${profileOpen ? 'is-open' : ''}`} id="profile-panel" role="dialog" aria-label={t('个人介绍', 'About')} aria-hidden={!profileOpen}>
          <div className="profile-panel-head"><span>{profile.panelTitle}</span><button type="button" onClick={() => setProfileOpen(false)} aria-label={t('关闭个人介绍', 'Close profile')}>×</button></div>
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
        <aside className={`profile-panel pricing-panel ${pricingOpen ? 'is-open' : ''}`} id="pricing-panel" role="dialog" aria-label={t('报价明细', 'Pricing')} aria-hidden={!pricingOpen}>
          <div className="profile-panel-head"><span>{pricing.panelTitle}</span><button type="button" onClick={() => setPricingOpen(false)} aria-label={t('关闭报价明细', 'Close pricing')}>×</button></div>
          <div className="pricing-intro">
            <span>{pricing.eyebrow}</span>
            <h2>{pricing.title}<em>{pricing.subtitle}</em></h2>
            <p>{pricing.intro}</p>
          </div>
          <div className="pricing-grid">
            {pricing.groups.map(({ number, title, english, featured, rows }, index) => (
              <article key={index} className={featured ? 'pricing-feature' : undefined}>
                <h3><span>{number}</span>{title} {!en && <small>{english}</small>}</h3>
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
            {!en && <p className="hero-slogan-en">{home.sloganEnglish}</p>}
            <div className="hero-identity">
              <strong>{home.identityName}</strong>
              {!en && <span>{home.identityEnglish}</span>}
              <small>{home.identityEducation}</small>
            </div>
          </div>
        </div>
      </section>

      <section className="works section" id="works">
        <div className="shell section-heading works-heading"><span>{home.worksKicker}</span><h2>{home.worksHeading}</h2></div>
        <div className="project-list shell">
          {projects.map((project, index) => (
            <article className="project" key={project.index}>
              <div className="project-rail">
                <div className="project-identity">
                  <strong>{project.index}</strong>
                  {project.logo && <DeferredImage className="project-logo" src={project.logo} alt={project.title + t('项目图标', ' logo')} />}
                  <h3>{project.title}</h3>
                </div>
                <time>{project.year}</time>
              </div>
              <div className="project-main">
                <button type="button" className="project-image" aria-haspopup="dialog"
                  onClick={() => openProject('works', index)} aria-label={t('查看', 'View ') + project.title}>
                  <DeferredImage src={thumbnails[project.image] || project.image} alt={project.title} />
                  <span className="project-open-cue">{t('查看项目', 'View project')} <MoveRight size={17} /></span>
                </button>
                <div className="project-copy"><p>{project.subtitle}</p></div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="strengths collaboration section shell" id="collaboration">
        <div className="section-heading collaboration-heading"><span>{collaborations.kicker}</span><div><h2>{collaborations.title}</h2><p>{collaborations.description}</p></div></div>
        <div className="collaboration-project-rows">
          {groups.slice(1).map(group => group.projects.length > 0 && (
            <section className="collaboration-project-row" key={group.id} id={group.id}>
              <header className="collaboration-row-heading">
                <div><span>{group.kicker}</span><h3>{group.title}</h3></div>
                <p>{group.description}</p>
              </header>
              <CollaborationCarousel collection={group} onOpenProject={index => openProject(group.id, index)} />
            </section>
          ))}
          <DrawingArchive library={data.drawings} studio={studioTitle} logo={home.logo} />
        </div>
      </section>

      <ContactSection data={data} onOpenProject={project => openProject('works', projects.indexOf(project))} />
      {currentGroup && <Viewer category={currentGroup} studio={studioTitle} logo={home.logo}
        initialFolder={open.index} onClose={() => setOpen(null)} />}
      {portfolioOpen && <PortfolioDialog lang={lang} book={book} onClose={() => setPortfolioOpen(false)} />}
    </main>
  )
}

export default function App({ drawings = content.drawings, overrides = translations, source = content }) {
  return <LocaleProvider overrides={overrides}><Portfolio drawings={drawings} source={source} /></LocaleProvider>
}
