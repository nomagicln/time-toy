import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from 'motion/react'
import { LocaleContext, useLocale } from './i18n/context'
import { saveLanguage } from './i18n/detect'
import { makeLocale } from './i18n/locale'
import { languages, type Language } from './i18n/messages'
import { groups, modes, type Mode } from './time/model'
import { Workbench } from './tools/Workbench'
import { Button, Icon, IconButton, Popup, usePopup } from './ui/controls'
import { InteractionProvider, springs } from './ui/motion'
import { Sticker } from './ui/Sticker'
import { Planet } from './ui/Space'
import { TodayContext, useBrowserDay, useToday } from './ui/useToday'
import { transitionPage } from './ui/viewTransition'

const clock = `${import.meta.env.BASE_URL}clock.svg`

function currentMode(): Mode {
  return modes.find(mode => location.hash === `#${mode}`) ?? 'distance'
}

function Navigation({ mode, select }: { mode: Mode, select: (mode: Mode) => void }) {
  const { translate, language } = useLocale()
  const { anchor, open, toggle, close, id, triggerProps } = usePopup()
  const [ring, setRing] = useState(0)
  return <div className="navigation" ref={anchor}>
    <Button className="menu-trigger" feedback="none" aria-label={translate('tools')} onClick={toggle} {...triggerProps}>
      <Icon name="menu" size={21} /><Sticker kind={mode} size={24} /><span>{translate(mode)}</span>
    </Button>
    <nav id={id} aria-label={translate('tools')} data-open={open}>
      <div className="brand">
        <Button className="brand-clock" feedback="press" aria-label={translate('windClock')} onClick={() => setRing(count => count + 1)}>
          <motion.img key={ring} src={clock} alt="" width="54" height="54"
            initial={{ rotate: 0, scale: 1, y: 0 }}
            animate={ring > 0 ? {
              rotate: [0, -15, 13, -9, 6, -3, 0], scale: [1, 1.07, 0.97, 1.045, 0.985, 1.015, 1], y: [0, -2, 1, -1, 0, 0, 0],
            } : { rotate: 0, scale: 1, y: 0 }}
            transition={ring > 0 ? { duration: 0.78, ease: [0.2, 0.8, 0.25, 1] } : undefined} />
        </Button>
        <div><strong>{translate('brand')}</strong>{language === 'zh-CN' && <span>TIME TOY</span>}</div>
        <IconButton className="close-nav" icon="close" label={translate('close')} onClick={close} />
      </div>
      {(Object.keys(groups) as (keyof typeof groups)[]).map(key => <div className="nav-group" key={key}>
        <div className="group-name">{translate(key)}</div>
        {groups[key].map(item => {
          const active = mode === item
          return <Button className="nav-item" key={item} data-mode={item} aria-current={active ? 'page' : undefined}
            onClick={() => { select(item); if (open) close() }}>
            <AnimatePresence initial={false}>
              {active && <motion.span className="motion-pill nav-marker" initial={{ scale: 0.86 }}
                animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.12 } }}
                transition={springs.indicator} />}
            </AnimatePresence>
            <Sticker kind={item} /><span className="nav-label">{translate(item)}</span>
          </Button>
        })}
      </div>)}
      <Planet />
    </nav>
  </div>
}

const Toolbar = memo(function Toolbar({ setLanguage }: {
  setLanguage: (next: Language, done: () => void) => void
}) {
  const { translate, fullDate, weekDay, language } = useLocale()
  const today = useToday()
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? 'dark')
  const { anchor, open, toggle, close, id, triggerProps } = usePopup()
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'dark' ? '#11152b' : '#f5f6ff')
    try { localStorage.setItem('time-toy.theme', theme) } catch {}
  }, [theme])
  function chooseTheme(next: 'light' | 'dark', button: HTMLButtonElement) {
    if (next === theme) return
    const bounds = button.getBoundingClientRect()
    const origin = { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 }
    transitionPage('theme', () => {
      document.documentElement.dataset.theme = next
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', next === 'dark' ? '#11152b' : '#f5f6ff')
      setTheme(next)
    }, origin)
  }
  return <header className="toolbar">
    <div className="today">
      <Icon name="date" size={19} /><span>{translate('today')}</span><b>{fullDate(today)}</b><span>{weekDay(today)}</span>
    </div>
    <div ref={anchor} className="language">
      <Button className="lang-toggle" feedback="press" aria-label={translate('language')} onClick={toggle} {...triggerProps}>
        <motion.span className="lang-globe" key={language} initial={{ rotate: -32, scale: 0.72, opacity: 0.35 }}
          animate={{ rotate: 0, scale: 1, opacity: 1 }} transition={springs.icon}><Icon name="language" size={18} /></motion.span>
        <span className="lang-label">{languages.find(([code]) => code === language)?.[1]}</span>
        <motion.span className="lang-chevron" initial={false} animate={{ rotate: open ? 180 : 0 }} transition={springs.icon}>
          <Icon name="down" size={15} />
        </motion.span>
      </Button>
      {open && <Popup className="lang-options" id={id} role="group" aria-label={translate('language')}>
        {languages.map(([code, name]) => <Button key={code} lang={code} aria-pressed={language === code}
          feedback="press" onClick={() => setLanguage(code, close)}>
          {name}{language === code && <Icon name="check" size={16} />}
        </Button>)}
      </Popup>}
    </div>
    <div className="theme-toggle">
      <LayoutGroup id="theme-switch">
        {(['light', 'dark'] as const).map(option => {
          const active = theme === option
          return <IconButton key={option} label={translate(option)} feedback="press" size={18}
            aria-pressed={active} onClick={event => chooseTheme(option, event.currentTarget)}>
            {active && <motion.span layoutId="theme-active" className="motion-pill theme-pill" transition={springs.indicator} />}
            <motion.span className="theme-icon" initial={false} transition={springs.icon}
              animate={{ rotate: active && option === 'light' ? 360 : active ? 0 : option === 'dark' ? -24 : 0, scale: active ? 1 : 0.86 }}>
              <Icon name={option} size={18} />
            </motion.span>
          </IconButton>
        })}
      </LayoutGroup>
    </div>
  </header>
})

export default function App({ initialLanguage }: { initialLanguage: Language }) {
  const [mode, setMode] = useState(currentMode)
  const [language, setLanguage] = useState(initialLanguage)
  const locale = useMemo(() => makeLocale(language), [language])
  const today = useBrowserDay()
  const select = useCallback((next: Mode) => {
    if (next === currentMode()) return
    setMode(next)
    location.hash = next
  }, [])
  const chooseLanguage = useCallback((next: Language, done: () => void) => {
    const apply = () => {
      saveLanguage(next)
      setLanguage(next)
      done()
    }
    if (next === language) apply()
    else transitionPage('language', apply)
  }, [language])
  useEffect(() => {
    const update = () => setMode(currentMode())
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  useLayoutEffect(() => {
    document.documentElement.lang = locale.language
    document.documentElement.dir = locale.direction
    document.title = `${locale.translate(mode)} · ${locale.translate('brand')}`
  }, [mode, locale])
  return <MotionConfig reducedMotion="user" transition={springs.tactile}>
    <InteractionProvider>
      <LocaleContext.Provider value={locale}>
        <TodayContext.Provider value={today}>
          <div className="app">
            <Navigation mode={mode} select={select} />
            <Toolbar setLanguage={chooseLanguage} />
            <Workbench mode={mode} />
          </div>
        </TodayContext.Provider>
      </LocaleContext.Provider>
    </InteractionProvider>
  </MotionConfig>
}
