type Listener = EventListenerOrEventListenerObject

const isCapture = (options?: boolean | EventListenerOptions) =>
  typeof options === 'boolean' ? options : options?.capture === true

/**
 * Stand-in for `window` in tests. It delivers an event the way a key press or
 * a pointer release on the page reaches the window: its capture listeners
 * first, then — unless one stopped the propagation — its bubbling listeners.
 * A listener that throws does not stop the others, and the first error is
 * thrown back to the caller of `dispatchEvent`, so a test can see it (Node's
 * plain EventTarget runs listeners in registration order and reports errors
 * out of band).
 */
export class PageWindow extends EventTarget {
  readonly #listeners = { capture: new Map<string, Listener[]>(), bubble: new Map<string, Listener[]>() }
  /** Listeners added with `{ once: true }`: removed as they run. */
  readonly #once = new WeakSet<Listener>()

  override addEventListener(type: string, listener: Listener | null, options?: boolean | AddEventListenerOptions) {
    if (!listener) return
    const phase = this.#listeners[isCapture(options) ? 'capture' : 'bubble']
    const list = phase.get(type) ?? []
    if (!list.includes(listener)) list.push(listener)
    phase.set(type, list)
    if (typeof options === 'object' && options.once) this.#once.add(listener)
  }

  override removeEventListener(type: string, listener: Listener | null, options?: boolean | EventListenerOptions) {
    if (!listener) return
    const phase = this.#listeners[isCapture(options) ? 'capture' : 'bubble']
    phase.set(
      type,
      (phase.get(type) ?? []).filter((candidate) => candidate !== listener),
    )
  }

  override dispatchEvent(event: Event): boolean {
    let stopped = false
    let stoppedNow = false
    const stop = event.stopPropagation.bind(event)
    const stopImmediate = event.stopImmediatePropagation.bind(event)
    // A test may have set its own target (a field the key is typed into).
    if (!Object.hasOwn(event, 'target')) Object.defineProperty(event, 'target', { configurable: true, value: this })
    Object.defineProperties(event, {
      currentTarget: { configurable: true, value: this },
      stopPropagation: { configurable: true, value: () => ((stopped = true), stop()) },
      stopImmediatePropagation: {
        configurable: true,
        value: () => ((stopped = true), (stoppedNow = true), stopImmediate()),
      },
    })
    let firstError: unknown
    let failed = false
    for (const phase of ['capture', 'bubble'] as const) {
      if (phase === 'bubble' && stopped) break
      for (const listener of [...(this.#listeners[phase].get(event.type) ?? [])]) {
        if (stoppedNow) break
        if (this.#once.has(listener)) {
          this.#once.delete(listener)
          this.removeEventListener(event.type, listener, phase === 'capture')
        }
        try {
          if (typeof listener === 'function') listener.call(this, event)
          else listener.handleEvent(event)
        } catch (error) {
          if (!failed) firstError = error
          failed = true
        }
      }
    }
    if (failed) throw firstError
    return !event.defaultPrevented
  }
}
