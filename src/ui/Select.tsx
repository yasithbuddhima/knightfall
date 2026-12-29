import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronDown } from 'lucide-react'

type SelectProps<T extends string | number> = {
  label: string
  icon?: ReactNode
  value: T
  options: { value: T; label: string }[]
  onSelect: (value: T) => void
}

export function Select<T extends string | number>({ label, icon, options, value, onSelect }: SelectProps<T>) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    function close(e: Event) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('focusin', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('focusin', close)
    }
  }, [open])
  const selected = options.find((opt) => opt.value === value)?.label
  return (
    <div
      ref={ref}
      className="dropdown"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation()
          setOpen(false)
          trigger.current?.focus()
        }
      }}
    >
      <button
        ref={trigger}
        className="select-button"
        aria-expanded={open}
        aria-label={label + ', ' + selected}
        onClick={() => setOpen(!open)}
      >
        {icon}
        {selected}
        <ChevronDown size={15} />
      </button>
      {open && (
        <div className="options">
          {options.map((opt) => (
            <button
              key={opt.value}
              aria-pressed={value === opt.value}
              onClick={() => {
                onSelect(opt.value)
                setOpen(false)
                trigger.current?.focus()
              }}
            >
              {opt.label}
              {opt.value === value && <Check size={16} />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
