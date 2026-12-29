import React, { useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CaretDown, Check, SpinnerGap } from '@phosphor-icons/react'

export function Button({
  variant = '',
  className = '',
  loading = false,
  disabled,
  children,
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      className={['kbButton', variant, className].filter(Boolean).join(' ')}
      disabled={loading || disabled}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <SpinnerGap aria-hidden className="spinning" />}
      {children}
    </button>
  )
}

export function Link({ className = '', ...props }) {
  return <a className={'kbLink ' + className} {...props} />
}

export function Toggle({ pressed, ...props }) {
  return <Button aria-pressed={pressed} {...props} />
}

export function TextField({ multiline, ...props }) {
  const Tag = multiline ? 'textarea' : 'input'
  return <Tag data-kb="text" {...props} />
}

export function CheckField({ type = 'checkbox', ...props }) {
  return <input data-kb="check" type={type} {...props} />
}

export function CheckChoice({ checked, onChange, children }) {
  return (
    <label className="consentLine kbCheckChoice">
      <CheckField checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>{children}</span>
    </label>
  )
}

export function Slider({ overlay, ...props }) {
  return <input data-kb={overlay ? 'overlay' : 'slider'} type="range" {...props} />
}

// Keep the same button DOM for illustrated choices and separate narration controls.
// Only the selected (or first available) answer is a Tab stop in each group.
export function RadioGroup({ children, graded = false, ...props }) {
  const root = useRef(null)
  const options = () => Array.from(root.current.querySelectorAll('[role="radio"]:enabled'))
  useLayoutEffect(() => {
    const items = options()
    const current = items.find((item) => item.getAttribute('aria-checked') === 'true') || items[0]
    for (const item of items) item.tabIndex = item === current ? 0 : -1
  })
  function move(event) {
    if (event.target.getAttribute('role') !== 'radio' || event.altKey || event.metaKey || event.ctrlKey)
      return
    const items = options()
    const i = items.indexOf(event.target)
    const last = items.length - 1
    const target = {
      Home: 0,
      End: last,
      ArrowLeft: i ? i - 1 : last,
      ArrowUp: i ? i - 1 : last,
      ArrowRight: i === last ? 0 : i + 1,
      ArrowDown: i === last ? 0 : i + 1,
    }[event.key]
    if (target === undefined || i < 0) return
    event.preventDefault()
    items[target].focus()
    // An answer click is graded immediately. Browsing must never submit a guess.
    if (!graded && i !== target) items[target].click()
  }
  return (
    <div {...props} ref={root} role="radiogroup" data-graded={graded || undefined} onKeyDown={move}>
      {children}
    </div>
  )
}

export function Radio({ checked, ...props }) {
  return <Button role="radio" aria-checked={checked} {...props} />
}

// Show all short options at once, with the same value/label pairs as Dropdown.
export function ChoiceField({ label, options, value, onChange, className = '' }) {
  return (
    <div className={'kbChoiceField ' + className}>
      <strong>{label}</strong>
      <RadioGroup aria-label={label}>
        {options.map(([key, text, icon]) => (
          <Radio key={key} checked={key === value} onClick={() => key !== value && onChange(key)}>
            {icon && <span aria-hidden>{icon}</span>}
            {text}
          </Radio>
        ))}
      </RadioGroup>
    </div>
  )
}

// A select-only combobox. Focus stays on the trigger. The list must live in the
// same modal top layer as the trigger, outside its scrolling form/label.
export function Dropdown({ value, options, onChange, disabled, required, 'aria-label': label }) {
  const id = useId()
  const trigger = useRef(null)
  const list = useRef(null)
  const search = useRef({ time: 0, text: '' })
  const [active, setActive] = useState(null)
  const selected = options.findIndex(([key]) => key === value)
  const open = active !== null && !!options[active] && !disabled
  const enabled = options.flatMap(([, , locked], i) => (locked ? [] : [i]))
  const first = enabled[0]
  const last = enabled.at(-1)
  const initial = enabled.includes(selected) ? selected : first

  useLayoutEffect(() => {
    if (!open) return
    const anchor = trigger.current
    const menu = list.current
    const modal = anchor.closest('dialog')
    const viewport = window.visualViewport
    function place() {
      const rect = anchor.getBoundingClientRect()
      const top = viewport?.offsetTop || 0
      const bottom = top + (viewport?.height || innerHeight)
      const width = Math.min(Math.max(rect.width, 176), document.documentElement.clientWidth - 24)
      const above = rect.top - top - 14
      const below = bottom - rect.bottom - 14
      const up = below < Math.min(menu.scrollHeight, 280) && above > below
      const bounds = modal?.getBoundingClientRect()
      if (
        rect.bottom < Math.max(top, bounds?.top ?? top) ||
        rect.top > Math.min(bottom, bounds?.bottom ?? bottom)
      )
        return setActive(null)
      Object.assign(menu.style, {
        width: width + 'px',
        left: Math.max(12, Math.min(rect.left, document.documentElement.clientWidth - width - 12)) + 'px',
        maxHeight: Math.max(0, Math.min(280, up ? above : below)) + 'px',
        top: (up ? rect.top - 6 : rect.bottom + 6) + 'px',
        transform: up ? 'translateY(-100%)' : '',
      })
    }
    function outside(event) {
      if (!anchor.contains(event.target) && !menu.contains(event.target)) setActive(null)
    }
    place()
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    viewport?.addEventListener('resize', place)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
      viewport?.removeEventListener('resize', place)
    }
  }, [open])

  useLayoutEffect(() => {
    if (open) list.current.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  function commit(i) {
    if (!enabled.includes(i)) return
    setActive(null)
    trigger.current.focus({ preventScroll: true })
    if (i !== selected) onChange(options[i][0])
  }
  function navigate(event) {
    if (event.ctrlKey || event.metaKey || event.isComposing) return
    const { key } = event
    const pos = enabled.indexOf(active)
    if (key === 'Tab') return setActive(null)
    if (key === 'Escape' && open) {
      event.stopPropagation()
      setActive(null)
    } else if (key === 'Enter' || key === ' ') {
      if (open) commit(active)
      else setActive(initial)
    } else if (key === 'ArrowDown' || key === 'ArrowUp') {
      setActive(
        !open ? initial : key === 'ArrowDown' ? (enabled[pos + 1] ?? last) : (enabled[pos - 1] ?? first),
      )
    } else if (key === 'Home' || key === 'End') {
      setActive(key === 'Home' ? first : last)
    } else if (key.length === 1 && !event.altKey) {
      const now = Date.now()
      const prefix = now - search.current.time < 650 ? search.current.text : ''
      search.current = { time: now, text: prefix + key.toLowerCase() }
      const match = enabled.find((i) => String(options[i][1]).toLowerCase().startsWith(search.current.text))
      if (match !== undefined) setActive(match)
    } else return
    event.preventDefault()
  }
  return (
    <>
      <Button
        ref={trigger}
        variant="kbDropdown"
        role="combobox"
        disabled={disabled || !enabled.length}
        aria-label={label}
        aria-required={required}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? id : undefined}
        aria-activedescendant={open ? id + '-' + active : undefined}
        onClick={() => {
          trigger.current.focus({ preventScroll: true })
          setActive(open ? null : initial)
        }}
        onKeyDown={navigate}
        onBlur={() => setActive(null)}
      >
        <span>{options[selected]?.[1]}</span>
        <CaretDown aria-hidden weight="bold" />
      </Button>
      {open &&
        createPortal(
          <div
            ref={list}
            id={id}
            className="kbMenu"
            role="listbox"
            aria-label={label}
            onMouseDown={(event) => event.preventDefault()}
          >
            {options.map(([key, text, locked], i) => (
              <div
                key={key}
                id={id + '-' + i}
                role="option"
                aria-selected={i === selected}
                aria-disabled={locked || undefined}
                data-active={active === i || undefined}
                onClick={() => commit(i)}
              >
                {text}
                {i === selected && <Check weight="bold" aria-hidden />}
              </div>
            ))}
          </div>,
          trigger.current.closest('dialog') || document.body,
        )}
    </>
  )
}
