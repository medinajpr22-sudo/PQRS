import { CheckIcon, ChevronDownIcon, SearchIcon } from "lucide-react"
import * as React from "react"

import { cn } from "@/lib/utils"

// Clases de tamaño/posición (w-44, lg:w-60, flex-1…): van al contenedor,
// para que el select y su flecha ocupen ese ancho y no toda la fila.
const LAYOUT_CLASS = /^([a-z0-9-]+:)*(w-|min-w-|max-w-|flex-|basis-|grow|shrink|self-)/

/** Desde cuántas opciones la lista trae buscador. */
const SEARCH_FROM = 8

const FIELD_CLASS =
  "border-input focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 aria-invalid:border-destructive dark:bg-input/30 h-9 w-full rounded-md border bg-transparent py-1 pr-9 pl-3 text-base shadow-xs outline-none transition-[color,box-shadow] focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"

type NativeSelectProps = React.ComponentProps<"select"> & {
  /**
   * Lista con buscador (se filtra mientras se escribe). Por defecto se activa
   * sola cuando hay más de 8 opciones; false la deja siempre nativa.
   */
  searchable?: boolean
}

/**
 * Select con el estilo del sistema (funciona dentro de <Form> sin estado).
 * Con muchas opciones se vuelve una lista con buscador: se escribe y se
 * filtra; el valor viaja en un campo oculto con el mismo «name».
 */
function NativeSelect({ className, children, searchable, ...props }: NativeSelectProps) {
  const tokens = (className ?? "").split(/\s+/).filter(Boolean)
  const layout = tokens.filter((t) => LAYOUT_CLASS.test(t))
  const look = tokens.filter((t) => !LAYOUT_CLASS.test(t))
  const hasWidth = layout.some((t) => /(^|:)(w-|flex-1)/.test(t))
  const options = React.useMemo(() => collectOptions(children), [children])
  const useSearch = searchable ?? options.filter((o) => o.value !== "").length > SEARCH_FROM

  if (useSearch && !props.multiple) {
    return (
      <SearchSelect
        {...props}
        options={options}
        wrapperClassName={cn("relative", !hasWidth && "w-full", layout.join(" "))}
        className={look.join(" ")}
      />
    )
  }

  return (
    <div className={cn("relative", !hasWidth && "w-full", layout.join(" "))}>
      <select data-slot="native-select" className={cn(FIELD_CLASS, "appearance-none", look.join(" "))} {...props}>
        {children}
      </select>
      <ChevronDownIcon className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2" />
    </div>
  )
}

type Option = { value: string; label: string; disabled?: boolean; group?: string }

function textOf(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return ""
  if (typeof node === "string" || typeof node === "number") return String(node)
  if (Array.isArray(node)) return node.map(textOf).join("")
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) return textOf(node.props.children)
  return ""
}

/** Las <option> (y <optgroup>) que llegan como hijos del select. */
function collectOptions(children: React.ReactNode, group?: string): Option[] {
  const out: Option[] = []

  React.Children.toArray(children).forEach((child) => {
    if (!React.isValidElement<Record<string, unknown>>(child)) return

    if (child.type === "option") {
      const p = child.props as { value?: unknown; children?: React.ReactNode; disabled?: boolean }
      const label = textOf(p.children)
      out.push({ value: p.value === undefined ? label : String(p.value), label, disabled: p.disabled, group })
    } else if (child.type === "optgroup") {
      const p = child.props as { label?: string; children?: React.ReactNode }
      out.push(...collectOptions(p.children, p.label))
    } else if (child.type === React.Fragment) {
      out.push(...collectOptions((child.props as { children?: React.ReactNode }).children, group))
    }
  })

  return out
}

/** Sin tildes ni mayúsculas, para buscar «eps» y encontrar «EPS Sanitas». */
function normalize(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
}

function searchPlaceholder(): string {
  const lang = typeof document !== "undefined" ? document.documentElement.lang : "es"
  if (lang.startsWith("en")) return "Type to search…"
  if (lang.startsWith("pt")) return "Digite para buscar…"
  return "Escribe para buscar…"
}

function emptyText(): string {
  const lang = typeof document !== "undefined" ? document.documentElement.lang : "es"
  if (lang.startsWith("en")) return "No results"
  if (lang.startsWith("pt")) return "Nenhum resultado"
  return "Sin resultados"
}

function SearchSelect({
  options,
  wrapperClassName,
  className,
  value,
  defaultValue,
  onChange,
  name,
  id,
  disabled,
  required,
  form,
  ...rest
}: Omit<NativeSelectProps, "children"> & { options: Option[]; wrapperClassName: string }) {
  const controlled = value !== undefined
  const [inner, setInner] = React.useState(String(defaultValue ?? options[0]?.value ?? ""))
  const current = controlled ? String(value ?? "") : inner
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const [active, setActive] = React.useState(0)
  const [upward, setUpward] = React.useState(false)
  const wrapperRef = React.useRef<HTMLDivElement>(null)
  const buttonRef = React.useRef<HTMLButtonElement>(null)
  const searchRef = React.useRef<HTMLInputElement>(null)
  const listRef = React.useRef<HTMLUListElement>(null)
  const listId = React.useId()

  const selected = options.find((o) => o.value === current)
  const placeholder = options.find((o) => o.value === "")
  const filtered = React.useMemo(() => {
    const q = normalize(query.trim())
    return q === "" ? options : options.filter((o) => o.value !== "" && normalize(o.label).includes(q))
  }, [options, query])

  const openList = (initial = "") => {
    if (disabled) return
    const rect = wrapperRef.current?.getBoundingClientRect()
    setUpward(rect ? window.innerHeight - rect.bottom < 340 && rect.top > 340 : false)
    setQuery(initial)
    setOpen(true)
  }

  const close = (focusButton = true) => {
    setOpen(false)
    setQuery("")
    if (focusButton) buttonRef.current?.focus()
  }

  const choose = (option: Option) => {
    if (option.disabled) return
    if (!controlled) setInner(option.value)
    onChange?.({
      target: { value: option.value, name },
      currentTarget: { value: option.value, name },
    } as unknown as React.ChangeEvent<HTMLSelectElement>)
    close()
  }

  // Al abrir: foco en el buscador y la opción elegida a la vista.
  React.useEffect(() => {
    if (!open) return
    const index = filtered.findIndex((o) => o.value === current)
    setActive(index >= 0 ? index : 0)
    requestAnimationFrame(() => searchRef.current?.focus())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  React.useEffect(() => {
    if (!open) return
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" })
  }, [active, open])

  // Clic afuera: cierra.
  React.useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) close(false)
    }
    document.addEventListener("mousedown", onDown)
    return () => document.removeEventListener("mousedown", onDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const onSearchKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setActive((i) => Math.min(i + 1, filtered.length - 1))
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setActive((i) => Math.max(i - 1, 0))
    } else if (e.key === "Enter") {
      e.preventDefault()
      const option = filtered[active]
      if (option) choose(option)
    } else if (e.key === "Escape") {
      e.preventDefault()
      close()
    } else if (e.key === "Tab") {
      close(false)
    }
  }

  const onButtonKey = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault()
      openList()
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && e.key !== " ") {
      // Escribir sobre el campo abre la lista ya filtrando.
      e.preventDefault()
      openList(e.key)
    }
  }

  let lastGroup: string | undefined

  return (
    <div ref={wrapperRef} className={wrapperClassName}>
      {name && <input type="hidden" name={name} value={current} form={form} />}
      <button
        ref={buttonRef}
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-haspopup="listbox"
        aria-required={required || undefined}
        aria-invalid={rest["aria-invalid"]}
        aria-label={rest["aria-label"]}
        aria-describedby={rest["aria-describedby"]}
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onButtonKey}
        data-slot="native-select"
        className={cn(FIELD_CLASS, "text-left", className)}
      >
        <span className={cn("block truncate", (!selected || selected.value === "") && "text-muted-foreground")}>
          {selected?.label ?? placeholder?.label ?? ""}
        </span>
      </button>
      <ChevronDownIcon
        className={cn(
          "text-muted-foreground pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 transition-transform",
          open && "rotate-180"
        )}
      />

      {open && (
        <div
          className={cn(
            "bg-popover text-popover-foreground animate-in fade-in-0 zoom-in-95 absolute left-0 z-50 w-full min-w-[16rem] overflow-hidden rounded-xl border shadow-xl",
            upward ? "bottom-full mb-1.5" : "top-full mt-1.5"
          )}
        >
          <div className="flex items-center gap-2 border-b px-3">
            <SearchIcon className="text-muted-foreground size-4 shrink-0" />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setActive(0)
              }}
              onKeyDown={onSearchKey}
              placeholder={searchPlaceholder()}
              aria-label={searchPlaceholder()}
              aria-controls={listId}
              className="placeholder:text-muted-foreground h-10 w-full bg-transparent text-sm outline-none"
            />
          </div>
          <ul ref={listRef} id={listId} role="listbox" className="max-h-72 overflow-y-auto p-1.5">
            {filtered.length === 0 && (
              <li className="text-muted-foreground px-3 py-6 text-center text-sm">{emptyText()}</li>
            )}
            {filtered.map((option, index) => {
              const header = option.group !== lastGroup && option.group ? option.group : null
              lastGroup = option.group
              const isSelected = option.value === current

              return (
                <React.Fragment key={`${option.group ?? ""}|${option.value}`}>
                  {header && (
                    <li
                      role="presentation"
                      className="text-muted-foreground px-2.5 pt-2.5 pb-1 text-[11px] font-semibold tracking-wide uppercase"
                    >
                      {header}
                    </li>
                  )}
                  <li
                    role="option"
                    data-index={index}
                    aria-selected={isSelected}
                    aria-disabled={option.disabled || undefined}
                    onMouseEnter={() => setActive(index)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => choose(option)}
                    className={cn(
                      "flex cursor-pointer items-start gap-2 rounded-lg px-2.5 py-2 text-sm leading-snug",
                      index === active && "bg-accent text-accent-foreground",
                      isSelected && "font-semibold",
                      option.value === "" && "text-muted-foreground",
                      option.disabled && "pointer-events-none opacity-50"
                    )}
                  >
                    <CheckIcon className={cn("text-primary mt-0.5 size-4 shrink-0", !isSelected && "invisible")} />
                    <span className="min-w-0 break-words">{option.label}</span>
                  </li>
                </React.Fragment>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}

export { NativeSelect }
