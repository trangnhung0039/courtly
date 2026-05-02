'use client'

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import { CaretDown } from '@phosphor-icons/react'
export type OwnerSelectOption = { value: string; label: string }

const defaultTriggerClass =
  'flex h-12 w-full items-center justify-between gap-2 rounded-xl border border-grey-100 bg-white px-3 text-left text-base text-grey-900 outline-none transition-shadow hover:shadow-[0_0_0_1px_rgba(9,25,72,0.16),0_1px_2px_rgba(9,25,72,0.16)] focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4] disabled:bg-grey-50 disabled:text-grey-300 disabled:hover:shadow-none'

const invalidTriggerRing =
  ' focus:shadow-[0_0_0_3px_rgba(223,28,65,0.24),0_0_0_2px_white,0_0_0_1px_#DF1C41]'

const LIST_GAP_PX = 4
const LIST_MAX_PX = 240
const LIST_MIN_PX = 96

function measureListPlacement(trigger: HTMLElement): {
  placement: 'top' | 'bottom'
  maxHeight: number
} {
  const rect = trigger.getBoundingClientRect()
  const spaceBelow = window.innerHeight - rect.bottom - LIST_GAP_PX
  const spaceAbove = rect.top - LIST_GAP_PX

  const tightBelow = spaceBelow < LIST_MIN_PX
  const moreRoomAbove = spaceAbove > spaceBelow

  const placement: 'top' | 'bottom' =
    tightBelow && moreRoomAbove ? 'top' : 'bottom'

  const raw =
    placement === 'bottom'
      ? spaceBelow - LIST_GAP_PX
      : spaceAbove - LIST_GAP_PX
  const maxHeight = Math.min(LIST_MAX_PX, Math.max(48, raw))

  return { placement, maxHeight }
}

export function OwnerSelect({
  id: externalId,
  value,
  onChange,
  options,
  placeholder,
  disabled,
  'aria-invalid': ariaInvalid,
  className,
  triggerClassName,
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  options: OwnerSelectOption[]
  placeholder?: string
  disabled?: boolean
  'aria-invalid'?: boolean
  className?: string
  triggerClassName?: string
}) {
  const uid = useId()
  const id = externalId ?? uid
  const listboxId = `${id}-listbox`
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  const [highlight, setHighlight] = useState(0)
  const [listPlacement, setListPlacement] = useState<'top' | 'bottom'>(
    'bottom',
  )
  const [listMaxHeight, setListMaxHeight] = useState(LIST_MAX_PX)

  const selected = options.find((o) => o.value === value)
  const display =
    selected?.label ??
    (value === '' ? (placeholder ?? '') : value || (placeholder ?? ''))
  const showMuted = !selected && value === '' && !!placeholder

  useEffect(() => {
    if (!open) return
    const idx = options.findIndex((o) => o.value === value)
    setHighlight(idx >= 0 ? idx : 0)
  }, [open, options, value])

  useLayoutEffect(() => {
    if (!open || !btnRef.current) return

    const update = () => {
      const el = btnRef.current
      if (!el) return
      const { placement, maxHeight } = measureListPlacement(el)
      setListPlacement(placement)
      setListMaxHeight(maxHeight)
    }

    update()
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [open, options.length])

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  const close = useCallback(() => setOpen(false), [])

  const pick = useCallback(
    (v: string) => {
      onChange(v)
      close()
      btnRef.current?.focus()
    },
    [onChange, close],
  )

  const onBtnKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault()
      setOpen(true)
      return
    }
    if (!open) return
    if (e.key === 'Escape') {
      e.preventDefault()
      close()
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlight((i) => Math.min(i + 1, Math.max(0, options.length - 1)))
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlight((i) => Math.max(i - 1, 0))
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      const opt = options[highlight]
      if (opt) pick(opt.value)
    }
  }

  const triggerCls =
    (triggerClassName ?? defaultTriggerClass) +
    (ariaInvalid ? invalidTriggerRing : '')

  return (
    <div
      ref={wrapRef}
      className={['relative w-full', className].filter(Boolean).join(' ')}
    >
      <button
        ref={btnRef}
        type="button"
        id={id}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-invalid={ariaInvalid || undefined}
        className={triggerCls}
        onClick={() => !disabled && setOpen((o) => !o)}
        onKeyDown={onBtnKeyDown}
      >
        <span
          className={
            showMuted ? 'truncate text-grey-300' : 'truncate text-grey-900'
          }
        >
          {display || '\u00a0'}
        </span>
        <CaretDown
          size={18}
          className={`shrink-0 text-grey-400 transition-transform ${open ? 'rotate-180' : ''}`}
          weight="bold"
          aria-hidden
        />
      </button>
      {open && options.length > 0 && (
        <ul
          id={listboxId}
          role="listbox"
          style={{ maxHeight: listMaxHeight }}
          className={
            'absolute z-50 w-full overflow-auto rounded-xl border border-white/30 bg-white/90 py-1 shadow-lg backdrop-blur-xl ' +
            (listPlacement === 'top'
              ? 'bottom-full mb-1'
              : 'top-full mt-1')
          }
        >
          {options.map((opt, i) => {
            const isHi = i === highlight
            const isSel = opt.value === value
            return (
              <li
                key={opt.value === '' ? '__empty' : opt.value}
                role="option"
                aria-selected={isSel}
                className={`cursor-pointer px-3 py-2.5 text-sm text-grey-900 ${
                  isHi ? 'bg-grey-25' : ''
                } ${isSel ? 'font-semibold text-primary' : 'font-normal'}`}
                onMouseEnter={() => setHighlight(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(opt.value)}
              >
                {opt.label}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
