import {
  CalendarDays,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Clock,
} from "lucide-react"
import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Selector de fecha propio (con buen diseño en todos los navegadores) para
 * <Input type="date" | "month" | "datetime-local">. Recibe y entrega el
 * mismo texto que el campo nativo («2026-12-15», «2026-12»,
 * «2026-12-15T08:30»), y dentro de un <Form> viaja en un campo oculto.
 */

export type DateInputType = "date" | "month" | "datetime-local"

type Props = Omit<React.ComponentProps<"input">, "type" | "value" | "defaultValue"> & {
  type: DateInputType
  value?: string | number | readonly string[]
  defaultValue?: string | number | readonly string[]
}

const LAYOUT_CLASS = /^([a-z0-9-]+:)*(w-|min-w-|max-w-|flex-|basis-|grow|shrink|self-)/

const pad = (n: number) => String(n).padStart(2, "0")

type Parts = { y: number; m: number; d: number; h: number; min: number }

function parse(value: string, type: DateInputType): Parts | null {
  const match =
    type === "month"
      ? /^(\d{4})-(\d{2})$/.exec(value)
      : type === "date"
        ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
        : /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value)

  if (!match) return null

  return {
    y: Number(match[1]),
    m: Number(match[2]) - 1,
    d: Number(match[3] ?? 1),
    h: Number(match[4] ?? 0),
    min: Number(match[5] ?? 0),
  }
}

function serialize(p: Parts, type: DateInputType): string {
  const date = `${p.y}-${pad(p.m + 1)}`
  if (type === "month") return date
  if (type === "date") return `${date}-${pad(p.d)}`
  return `${date}-${pad(p.d)}T${pad(p.h)}:${pad(p.min)}`
}

/** Clave comparable (AAAAMMDD) para límites min/max. */
const dayKey = (y: number, m: number, d: number) => y * 10000 + (m + 1) * 100 + d

function locale(): string {
  return typeof document !== "undefined" && document.documentElement.lang ? document.documentElement.lang : "es"
}

function texts() {
  const lang = locale()
  if (lang.startsWith("en")) return { pick: "Choose a date", pickMonth: "Choose a month", today: "Today", now: "Now", thisMonth: "This month", clear: "Clear", done: "Done", time: "Time" }
  if (lang.startsWith("pt")) return { pick: "Escolha uma data", pickMonth: "Escolha um mês", today: "Hoje", now: "Agora", thisMonth: "Este mês", clear: "Limpar", done: "Pronto", time: "Hora" }
  return { pick: "Elegir fecha", pickMonth: "Elegir mes", today: "Hoy", now: "Ahora", thisMonth: "Este mes", clear: "Borrar", done: "Listo", time: "Hora" }
}

function monthName(m: number, style: "long" | "short" = "long"): string {
  const name = new Intl.DateTimeFormat(locale(), { month: style }).format(new Date(2026, m, 1)).replace(".", "")
  return name.charAt(0).toLocaleUpperCase() + name.slice(1)
}

function display(p: Parts | null, type: DateInputType): string {
  if (!p) return ""
  if (type === "month") return `${monthName(p.m)} ${p.y}`
  const date = new Intl.DateTimeFormat(locale(), { day: "numeric", month: "short", year: "numeric" }).format(new Date(p.y, p.m, p.d))
  return type === "date" ? date : `${date} · ${pad(p.h)}:${pad(p.min)}`
}

/** Iniciales de lunes a domingo («L M M J V S D»). */
function weekdays(): string[] {
  const format = new Intl.DateTimeFormat(locale(), { weekday: "narrow" })
  // 2026-11-30 fue lunes.
  return Array.from({ length: 7 }, (_, i) => format.format(new Date(2026, 10, 30 + i)).toLocaleUpperCase())
}

export function DateInput({
  type,
  value,
  defaultValue,
  onChange,
  name,
  id,
  min,
  max,
  disabled,
  required,
  placeholder,
  className,
  form,
  ...rest
}: Props) {
  const controlled = value !== undefined
  const [inner, setInner] = React.useState(String(defaultValue ?? ""))
  const current = controlled ? String(value ?? "") : inner
  const selected = parse(current, type)
  const today = new Date()
  const [open, setOpen] = React.useState(false)
  const [view, setView] = React.useState<"days" | "months" | "years">(type === "month" ? "months" : "days")
  const [cursor, setCursor] = React.useState({ y: today.getFullYear(), m: today.getMonth() })
  const [time, setTime] = React.useState({ h: selected?.h ?? 8, min: selected?.min ?? 0 })
  const [place, setPlace] = React.useState({ up: false, right: false })
  const wrapperRef = React.useRef<HTMLDivElement>(null)
  const buttonRef = React.useRef<HTMLButtonElement>(null)
  const t = texts()

  const minParts = typeof min === "string" ? parse(min.slice(0, type === "month" ? 7 : 10), type === "month" ? "month" : "date") : null
  const maxParts = typeof max === "string" ? parse(max.slice(0, type === "month" ? 7 : 10), type === "month" ? "month" : "date") : null
  const minKey = minParts ? dayKey(minParts.y, minParts.m, type === "month" ? 1 : minParts.d) : -Infinity
  const maxKey = maxParts ? dayKey(maxParts.y, maxParts.m, type === "month" ? 31 : maxParts.d) : Infinity

  const tokens = (className ?? "").split(/\s+/).filter(Boolean)
  const layout = tokens.filter((tk) => LAYOUT_CLASS.test(tk))
  const look = tokens.filter((tk) => !LAYOUT_CLASS.test(tk))
  const hasWidth = layout.some((tk) => /(^|:)(w-|flex-1)/.test(tk))

  const emit = (next: string) => {
    if (!controlled) setInner(next)
    onChange?.({
      target: { value: next, name },
      currentTarget: { value: next, name },
    } as unknown as React.ChangeEvent<HTMLInputElement>)
  }

  const openPicker = () => {
    if (disabled) return
    const base = selected ?? { y: today.getFullYear(), m: today.getMonth() }
    setCursor({ y: base.y, m: base.m })
    setView(type === "month" ? "months" : "days")
    setTime({ h: selected?.h ?? 8, min: selected?.min ?? 0 })
    const rect = wrapperRef.current?.getBoundingClientRect()
    if (rect) {
      setPlace({
        up: window.innerHeight - rect.bottom < 420 && rect.top > 420,
        right: rect.left + 320 > window.innerWidth,
      })
    }
    setOpen(true)
  }

  const close = () => {
    setOpen(false)
    buttonRef.current?.focus()
  }

  React.useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close()
    }
    document.addEventListener("mousedown", onDown)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onDown)
      document.removeEventListener("keydown", onKey)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const pickDay = (y: number, m: number, d: number) => {
    if (type === "date") {
      emit(serialize({ y, m, d, h: 0, min: 0 }, "date"))
      close()
    } else {
      emit(serialize({ y, m, d, ...time }, "datetime-local"))
    }
  }

  const pickMonth = (m: number) => {
    if (type === "month") {
      emit(serialize({ y: cursor.y, m, d: 1, h: 0, min: 0 }, "month"))
      close()
    } else {
      setCursor({ y: cursor.y, m })
      setView("days")
    }
  }

  const setClock = (next: { h: number; min: number }) => {
    setTime(next)
    if (selected) emit(serialize({ ...selected, ...next }, "datetime-local"))
  }

  const goToday = () => {
    const now = new Date()
    if (type === "month") {
      emit(serialize({ y: now.getFullYear(), m: now.getMonth(), d: 1, h: 0, min: 0 }, "month"))
      close()
    } else if (type === "date") {
      emit(serialize({ y: now.getFullYear(), m: now.getMonth(), d: now.getDate(), h: 0, min: 0 }, "date"))
      close()
    } else {
      const next = { h: now.getHours(), min: now.getMinutes() }
      setTime(next)
      setCursor({ y: now.getFullYear(), m: now.getMonth() })
      emit(serialize({ y: now.getFullYear(), m: now.getMonth(), d: now.getDate(), ...next }, "datetime-local"))
    }
  }

  // Cuadrícula de 6 semanas que empieza en lunes.
  const first = new Date(cursor.y, cursor.m, 1)
  const offset = (first.getDay() + 6) % 7
  const days = Array.from({ length: 42 }, (_, i) => new Date(cursor.y, cursor.m, 1 - offset + i))
  const yearStart = cursor.y - (cursor.y % 12)

  const step = (delta: number) => {
    if (view === "days") {
      const next = new Date(cursor.y, cursor.m + delta, 1)
      setCursor({ y: next.getFullYear(), m: next.getMonth() })
    } else if (view === "months") {
      setCursor({ ...cursor, y: cursor.y + delta })
    } else {
      setCursor({ ...cursor, y: cursor.y + delta * 12 })
    }
  }

  const title =
    view === "days" ? `${monthName(cursor.m)} ${cursor.y}` : view === "months" ? String(cursor.y) : `${yearStart} – ${yearStart + 11}`

  const Icon = type === "month" ? CalendarRange : CalendarDays

  return (
    <div ref={wrapperRef} className={cn("relative", !hasWidth && "w-full", layout.join(" "))}>
      {name &&
        (required ? (
          // Los campos ocultos no se validan: este sí, y el aviso «Completa
          // este campo» sale debajo del selector.
          <input
            name={name}
            value={current}
            form={form}
            required
            disabled={disabled}
            onChange={() => {}}
            onFocus={() => buttonRef.current?.focus()}
            tabIndex={-1}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-px w-full opacity-0"
          />
        ) : (
          <input type="hidden" name={name} value={current} form={form} />
        ))}
      <button
        ref={buttonRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-required={required || undefined}
        aria-invalid={rest["aria-invalid"]}
        aria-label={rest["aria-label"]}
        aria-describedby={rest["aria-describedby"]}
        onClick={() => (open ? setOpen(false) : openPicker())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault()
            openPicker()
          }
        }}
        data-slot="input"
        className={cn(
          "border-input focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 aria-invalid:border-destructive dark:bg-input/30 flex h-9 w-full min-w-0 items-center gap-2 rounded-md border bg-transparent px-3 py-1 text-left text-base shadow-xs outline-none transition-[color,box-shadow] focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          open && "border-ring ring-ring/50 ring-[3px]",
          look.join(" ")
        )}
      >
        <Icon className="text-muted-foreground size-4 shrink-0" />
        <span className={cn("truncate", !selected && "text-muted-foreground")}>
          {selected ? display(selected, type) : placeholder ?? (type === "month" ? t.pickMonth : t.pick)}
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          className={cn(
            "bg-popover text-popover-foreground animate-in fade-in-0 zoom-in-95 absolute z-50 w-[19.5rem] rounded-2xl border p-3 shadow-2xl",
            place.up ? "bottom-full mb-2" : "top-full mt-2",
            place.right ? "right-0" : "left-0"
          )}
        >
          <div className="flex items-center justify-between gap-1 pb-2">
            <button
              type="button"
              onClick={() => step(-1)}
              className="hover:bg-accent flex size-8 items-center justify-center rounded-full transition-colors"
              aria-label="Anterior"
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setView(view === "days" ? "months" : view === "months" ? "years" : type === "month" ? "months" : "days")}
              className="hover:bg-accent rounded-full px-3 py-1 text-sm font-semibold capitalize transition-colors"
            >
              {title}
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              className="hover:bg-accent flex size-8 items-center justify-center rounded-full transition-colors"
              aria-label="Siguiente"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>

          {view === "days" && (
            <>
              <div className="text-muted-foreground grid grid-cols-7 pb-1 text-center text-[11px] font-semibold">
                {weekdays().map((w, i) => (
                  <span key={i} className="py-1">
                    {w}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-0.5">
                {days.map((day) => {
                  const y = day.getFullYear()
                  const m = day.getMonth()
                  const d = day.getDate()
                  const key = dayKey(y, m, d)
                  const outside = m !== cursor.m
                  const isToday = y === today.getFullYear() && m === today.getMonth() && d === today.getDate()
                  const isSelected = !!selected && selected.y === y && selected.m === m && selected.d === d
                  const off = key < minKey || key > maxKey

                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={off}
                      onClick={() => pickDay(y, m, d)}
                      className={cn(
                        "relative flex h-9 items-center justify-center rounded-full text-sm tabular-nums transition-colors",
                        outside ? "text-muted-foreground/50" : "text-foreground",
                        !isSelected && !off && "hover:bg-accent",
                        isToday && !isSelected && "text-primary font-bold",
                        isSelected && "bg-primary text-primary-foreground font-semibold shadow-md",
                        off && "cursor-not-allowed opacity-30"
                      )}
                    >
                      {d}
                      {isToday && !isSelected && <span className="bg-primary absolute bottom-1 size-1 rounded-full" />}
                    </button>
                  )
                })}
              </div>
            </>
          )}

          {view === "months" && (
            <div className="grid grid-cols-3 gap-1.5 py-1">
              {Array.from({ length: 12 }, (_, m) => {
                const isSelected = !!selected && selected.y === cursor.y && selected.m === m
                const isNow = cursor.y === today.getFullYear() && m === today.getMonth()
                const off = dayKey(cursor.y, m, 31) < minKey || dayKey(cursor.y, m, 1) > maxKey

                return (
                  <button
                    key={m}
                    type="button"
                    disabled={off}
                    onClick={() => pickMonth(m)}
                    className={cn(
                      "rounded-xl py-3 text-sm transition-colors",
                      isSelected ? "bg-primary text-primary-foreground font-semibold shadow-md" : "hover:bg-accent",
                      isNow && !isSelected && "text-primary font-bold",
                      off && "cursor-not-allowed opacity-30"
                    )}
                  >
                    {monthName(m, "short")}
                  </button>
                )
              })}
            </div>
          )}

          {view === "years" && (
            <div className="grid grid-cols-3 gap-1.5 py-1">
              {Array.from({ length: 12 }, (_, i) => yearStart + i).map((y) => (
                <button
                  key={y}
                  type="button"
                  onClick={() => {
                    setCursor({ ...cursor, y })
                    setView("months")
                  }}
                  className={cn(
                    "rounded-xl py-3 text-sm tabular-nums transition-colors",
                    selected?.y === y ? "bg-primary text-primary-foreground font-semibold shadow-md" : "hover:bg-accent",
                    y === today.getFullYear() && selected?.y !== y && "text-primary font-bold"
                  )}
                >
                  {y}
                </button>
              ))}
            </div>
          )}

          {type === "datetime-local" && (
            <div className="mt-2 flex items-center gap-2 border-t pt-3">
              <Clock className="text-muted-foreground size-4" />
              <span className="text-sm font-medium">{t.time}</span>
              <div className="ml-auto flex items-center gap-1">
                <select
                  aria-label="Hora"
                  value={time.h}
                  onChange={(e) => setClock({ ...time, h: Number(e.target.value) })}
                  className="bg-muted h-8 rounded-lg px-2 text-sm tabular-nums outline-none"
                >
                  {Array.from({ length: 24 }, (_, h) => (
                    <option key={h} value={h}>
                      {pad(h)}
                    </option>
                  ))}
                </select>
                <span className="font-semibold">:</span>
                <select
                  aria-label="Minutos"
                  value={time.min}
                  onChange={(e) => setClock({ ...time, min: Number(e.target.value) })}
                  className="bg-muted h-8 rounded-lg px-2 text-sm tabular-nums outline-none"
                >
                  {Array.from({ length: 60 }, (_, mm) => (
                    <option key={mm} value={mm}>
                      {pad(mm)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="mt-3 flex items-center justify-between border-t pt-2">
            <button
              type="button"
              onClick={goToday}
              className="text-primary hover:bg-accent rounded-lg px-2.5 py-1.5 text-sm font-semibold transition-colors"
            >
              {type === "month" ? t.thisMonth : type === "date" ? t.today : t.now}
            </button>
            <div className="flex gap-1">
              {!required && current !== "" && (
                <button
                  type="button"
                  onClick={() => {
                    emit("")
                    close()
                  }}
                  className="text-muted-foreground hover:bg-accent rounded-lg px-2.5 py-1.5 text-sm transition-colors"
                >
                  {t.clear}
                </button>
              )}
              {type === "datetime-local" && (
                <button
                  type="button"
                  onClick={close}
                  className="bg-primary text-primary-foreground rounded-lg px-3 py-1.5 text-sm font-semibold"
                >
                  {t.done}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
