import { useId, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'

export interface Tab<T extends string> {
  id: T
  label: ReactNode
  content: ReactNode
}

/** Nearest ancestor that scrolls vertically (the panel, or the phone sheet). */
function scrollParent(element: HTMLElement): HTMLElement | null {
  for (let node = element.parentElement; node; node = node.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(node).overflowY)) return node
  }
  return null
}

/**
 * Report parts as tabs under a bar that sticks to the top of the panel. Every tab stays in
 * the DOM (inactive ones hidden) so the printed report still contains all of them.
 */
interface Props<T extends string> {
  tabs: Tab<T>[]
  active: T
  onSelect: (id: T) => void
  actions?: ReactNode
}

export function ReportTabs<T extends string>({ tabs, active, onSelect, actions }: Props<T>) {
  const base = useId()
  const root = useRef<HTMLDivElement>(null)
  const buttons = useRef(new Map<string, HTMLButtonElement>())
  const tabId = (id: string) => `${base}-tab-${id}`
  const panelId = (id: string) => `${base}-panel-${id}`

  // Where the panel stood when a tab was pressed. Firefox scrolls by itself while the tab
  // switches (scroll anchoring, or bringing the focused tab into view), a bit more each time.
  const held = useRef<number | null>(null)
  function hold() {
    const scroller = root.current && scrollParent(root.current)
    held.current = scroller ? scroller.scrollTop : null
  }

  // The new tab keeps the panel where it stood, or, switched from deep inside a long tab,
  // starts at its top with the bar where it sticks: nothing under the bar or the sheet handle.
  // Before paint, so a browser's own scrolling never shows.
  useLayoutEffect(() => {
    const element = root.current
    const scroller = element && scrollParent(element)
    const bar = element?.querySelector('.tab-bar')
    const start = held.current
    held.current = null
    if (!element || !scroller || !bar) return
    const stuck = parseFloat(getComputedStyle(scroller).paddingTop) + parseFloat(getComputedStyle(bar).top)
    const below = element.getBoundingClientRect().top - scroller.getBoundingClientRect().top - scroller.clientTop
    // Whole pixels: on fractional-pixel phones sub-pixel scroll values round unpredictably.
    const top = Math.round(scroller.scrollTop + below - stuck)
    const next = Math.min(start ?? scroller.scrollTop, top)
    if (Math.abs(scroller.scrollTop - next) >= 1) scroller.scrollTop = next
  }, [active])

  // Arrow keys move between tabs and open them (automatic activation).
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = tabs.findIndex((t) => t.id === active)
    const next = {
      ArrowRight: (index + 1) % tabs.length,
      ArrowLeft: (index - 1 + tabs.length) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    hold()
    onSelect(tabs[next].id)
    buttons.current.get(tabs[next].id)?.focus()
  }

  return (
    <div ref={root} className="tabbed">
      <div className="tab-bar no-print">
        <div role="tablist" aria-label="Części raportu" className="tab-list" onKeyDown={onKeyDown}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              ref={(button) => {
                if (button) buttons.current.set(tab.id, button)
                else buttons.current.delete(tab.id)
              }}
              id={tabId(tab.id)}
              type="button"
              role="tab"
              className="report-tab"
              aria-selected={tab.id === active}
              aria-controls={panelId(tab.id)}
              tabIndex={tab.id === active ? 0 : -1}
              onPointerDown={() => tab.id !== active && hold()}
              onClick={() => onSelect(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        {actions}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          id={panelId(tab.id)}
          role="tabpanel"
          className={`tab-panel tab-panel-${tab.id}`}
          aria-labelledby={tabId(tab.id)}
          tabIndex={0}
          hidden={tab.id !== active}
        >
          {tab.content}
        </div>
      ))}
    </div>
  )
}
