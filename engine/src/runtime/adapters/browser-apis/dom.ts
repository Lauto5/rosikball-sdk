import { parseDocument } from "htmlparser2";

export type AnyRecord = Record<string, any>;
export type ScriptLoader = (src: string, element: Element) => Promise<void> | void;

export class SimpleEventTarget {
  private readonly listeners = new Map<string, Set<(...args: any[]) => void>>();

  public addEventListener(type: string, fn: ((...args: any[]) => void) | null): void {
    if (!fn) return;
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)?.add(fn);
  }

  public removeEventListener(type: string, fn: ((...args: any[]) => void) | null): void {
    if (!fn) return;
    this.listeners.get(type)?.delete(fn);
  }

  public dispatchEvent(event: AnyRecord): boolean {
    const type = event && event.type;
    if (!type) return true;
    for (const fn of this.listeners.get(type) || []) {
      try {
        fn.call(this, event);
      } catch (error) {
        // Listeners are application code; surface the failure but keep the host alive.
        console.error(`[engine:dom] listener for ${type} threw:`, error);
      }
    }
    return true;
  }

  public fire(type: string, event: AnyRecord = {}): boolean {
    return this.dispatchEvent({ type, target: this, ...event });
  }
}

export class ClassList {
  public _set: Set<string> = new Set();

  public add(...names: string[]): void {
    for (const name of names) this._set.add(name);
  }

  public remove(...names: string[]): void {
    for (const name of names) this._set.delete(name);
  }

  public contains(name: string): boolean {
    return this._set.has(name);
  }

  public toggle(name: string): boolean {
    if (this._set.has(name)) {
      this._set.delete(name);
      return false;
    }
    this._set.add(name);
    return true;
  }

  public get value(): string {
    return [...this._set].join(" ");
  }
}

interface SimpleSelector {
  tag: string | null;
  id: string | null;
  classes: string[];
  attrs: Array<{ attr: string; op: string | null; val: string | undefined }>;
}

function parseSimpleSelector(selector: string): SimpleSelector | null {
  if (!selector) return null;
  let rest = String(selector);
  let tag: string | null = null;
  const tagMatch = /^([A-Za-z0-9*_-]+)/.exec(rest);
  if (tagMatch) {
    tag = tagMatch[1] === "*" ? null : tagMatch[1].toUpperCase();
    rest = rest.slice(tagMatch[0].length);
  }
  const ids: string[] = [];
  const classes: string[] = [];
  const attrs: SimpleSelector["attrs"] = [];
  const re = /([#.][A-Za-z0-9_-]+)|\[([A-Za-z0-9_:-]+)(?:([~|^$*]?=)\s*("([^"]*)"|'([^']*)'|([^\]]*)))?\]/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(rest))) {
    if (match.index !== last) return null;
    if (match[1]) {
      if (match[1][0] === "#") ids.push(match[1].slice(1));
      else classes.push(match[1].slice(1));
    } else {
      attrs.push({
        attr: match[2],
        op: match[3] || null,
        val: match[5] ?? match[6] ?? match[7],
      });
    }
    last = re.lastIndex;
  }
  if (last !== rest.length) return null;
  return { tag, id: ids[0] || null, classes, attrs };
}

function matchesSimple(element: Element, part: SimpleSelector): boolean {
  if (part.tag && element.tagName !== part.tag) return false;
  if (part.id && element.id !== part.id) return false;
  for (const cls of part.classes) if (!element.classList.contains(cls)) return false;
  for (const attr of part.attrs) {
    const actual = element.getAttribute(attr.attr);
    if (attr.op === null) {
      if (actual === null) return false;
      continue;
    }
    if (actual === null) return false;
    const value = attr.val == null ? "" : String(attr.val);
    if (attr.op === "=" && actual !== value) return false;
    if (attr.op === "~=" && !actual.split(/\s+/).includes(value)) return false;
    if (attr.op === "^=" && !actual.startsWith(value)) return false;
    if (attr.op === "$=" && !actual.endsWith(value)) return false;
    if (attr.op === "*=" && !actual.includes(value)) return false;
    if (attr.op === "|=" && actual !== value && !actual.startsWith(`${value}-`)) return false;
  }
  return true;
}

function collectDescendants(root: Element, out: Element[] = []): Element[] {
  for (const child of root.children) {
    out.push(child);
    collectDescendants(child, out);
  }
  return out;
}

export function queryAll(root: Element, selector: string): Element[] {
  const tokens = String(selector).replace(/>/g, " > ").trim().split(/\s+/).filter(Boolean);
  let current: Element[] = [root];
  let childMode = false;
  for (const token of tokens) {
    if (token === ">") {
      childMode = true;
      continue;
    }
    const part = parseSimpleSelector(token);
    if (!part) return [];
    const next: Element[] = [];
    for (const node of current) {
      const pool = childMode ? node.children : collectDescendants(node);
      for (const candidate of pool) if (matchesSimple(candidate, part)) next.push(candidate);
    }
    current = next;
    childMode = false;
    if (!current.length) break;
  }
  return current;
}

function htmlToElement(doc: Document, node: any): Element | null {
  if (node.type === "text") {
    const el = new Element("#text", doc);
    el.textContent = node.data || "";
    return el;
  }
  if (node.type === "comment") return null;
  const el = doc.createElement(node.name || "div");
  for (const [key, value] of Object.entries(node.attribs || {})) {
    el.setAttribute(key, value as string);
  }
  for (const child of node.children || []) {
    const converted = htmlToElement(doc, child);
    if (converted) el.appendChild(converted);
  }
  return el;
}

export class CSSStyleDeclaration {
  [key: string]: any;

  public setProperty(name: string, value: string): void {
    this[name] = value;
  }

  public removeProperty(name: string): string {
    const value = this[name];
    delete this[name];
    return value || "";
  }

  public getPropertyValue(name: string): string {
    return this[name] ?? "";
  }

  public getPropertyPriority(): string {
    return "";
  }

  public get cssText(): string {
    return Object.entries(this)
      .filter(([key, value]) => typeof value === "string" && key !== "cssText")
      .map(([key, value]) => `${key}:${value}`)
      .join(";");
  }

  public set cssText(value: string) {
    for (const declaration of String(value).split(";")) {
      const index = declaration.indexOf(":");
      if (index > 0) this[declaration.slice(0, index).trim()] = declaration.slice(index + 1).trim();
    }
  }
}

export class Element extends SimpleEventTarget {
  [key: string]: any;

  public tagName: string;
  public nodeName: string;
  public ownerDocument: Document;
  public style: CSSStyleDeclaration;
  public classList: ClassList;
  public children: Element[];
  public parentNode: Element | null;
  public attributes: Record<string, string>;
  public dataset: Record<string, string>;
  public textContent: string;
  public id: string;
  public width: number;
  public height: number;
  public clientWidth: number;
  public clientHeight: number;
  public src: string;
  public href: string;
  public onload: ((event?: unknown) => void) | null;
  public onerror: ((error?: unknown) => void) | null;
  public readyState: string;
  private _innerHTML: string;

  public constructor(tagName: string, ownerDocument: Document) {
    super();
    this.tagName = String(tagName).toUpperCase();
    this.nodeName = this.tagName;
    this.ownerDocument = ownerDocument;
    this.style = new CSSStyleDeclaration();
    this.classList = new ClassList();
    this.children = [];
    this.parentNode = null;
    this.attributes = {};
    this.dataset = {};
    this._innerHTML = "";
    this.textContent = "";
    this.id = "";
    this.width = 1280;
    this.height = 720;
    this.clientWidth = 1280;
    this.clientHeight = 720;
    this.src = "";
    this.href = "";
    this.onload = null;
    this.onerror = null;
    this.readyState = "complete";
  }

  public setAttribute(name: string, value: unknown): void {
    this.attributes[name] = String(value);
    if (name === "id") this.id = String(value);
    if (name === "src") this.src = String(value);
    if (name === "class") this.className = String(value);
    if (name.startsWith("data-")) {
      const key = name.slice(5).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
      this.dataset[key] = String(value);
    }
  }

  public getAttribute(name: string): string | null {
    return this.attributes[name] ?? null;
  }

  public hasAttribute(name: string): boolean {
    return Object.prototype.hasOwnProperty.call(this.attributes, name);
  }

  public toggleAttribute(name: string, force?: boolean): boolean {
    const has = this.hasAttribute(name);
    const shouldHave = force === undefined ? !has : !!force;
    if (shouldHave && !has) this.setAttribute(name, "");
    if (!shouldHave && has) this.removeAttribute(name);
    return shouldHave;
  }

  public removeAttribute(name: string): void {
    delete this.attributes[name];
    if (name.startsWith("data-")) {
      const key = name.slice(5).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
      delete this.dataset[key];
    }
  }

  public get className(): string {
    return this.classList.value;
  }

  public set className(value: string) {
    this.classList._set = new Set(String(value).split(/\s+/).filter(Boolean));
  }

  public remove(): void {
    if (this.parentNode) this.parentNode.removeChild(this);
  }

  public contains(other: Element | null): boolean {
    let parent = other && other.parentNode;
    while (parent) {
      if (parent === this) return true;
      parent = parent.parentNode;
    }
    return false;
  }

  public appendChild<T extends Element>(child: T): T {
    child.parentNode = this;
    this.children.push(child);
    if (child.tagName === "SCRIPT" && child.src) {
      const loader = (this.ownerDocument as AnyRecord).__scriptLoader as ScriptLoader | undefined;
      Promise.resolve(loader ? loader(child.src, child) : undefined).then(
        () => child.onload && child.onload(),
        (error) => child.onerror && child.onerror(error),
      );
    }
    return child;
  }

  public prepend<T extends Element>(child: T): T {
    child.parentNode = this;
    this.children.unshift(child);
    return child;
  }

  public append(...children: Array<Element | string>): Element {
    for (const child of children) {
      const node = typeof child === "string" ? new Element("#text", this.ownerDocument) : child;
      if (typeof child === "string") node.textContent = child;
      this.appendChild(node);
    }
    return this;
  }

  public before(...nodes: Element[]): void {
    if (!this.parentNode) return;
    for (const node of nodes) this.parentNode.insertBefore(node, this);
  }

  public after(...nodes: Element[]): void {
    if (!this.parentNode) return;
    const index = this.parentNode.children.indexOf(this);
    const reference = this.parentNode.children[index + 1] || null;
    for (const node of nodes) this.parentNode.insertBefore(node, reference);
  }

  public replaceWith(...nodes: Element[]): void {
    if (!this.parentNode) return;
    const parent = this.parentNode;
    const index = parent.children.indexOf(this);
    const reference = parent.children[index + 1] || null;
    parent.removeChild(this);
    for (const node of nodes) parent.insertBefore(node, reference);
  }

  public replaceChildren(...nodes: Array<Element | string>): void {
    for (const child of [...this.children]) this.removeChild(child);
    for (const node of nodes) {
      this.appendChild(typeof node === "string" ? this.ownerDocument.createTextNode(node) : node);
    }
  }

  public insertAdjacentHTML(position: string, html: string): void {
    const holder = this.ownerDocument.createElement("div");
    holder.innerHTML = html;
    const nodes = [...holder.children];
    if (position === "beforeend") {
      for (const node of nodes) this.appendChild(node);
    } else if (position === "afterbegin") {
      for (const node of nodes.reverse()) this.prepend(node);
    } else if (position === "beforebegin") {
      this.before(...nodes);
    } else if (position === "afterend") {
      this.after(...nodes);
    }
  }

  public insertAdjacentElement(position: string, element: Element): Element | null {
    if (position === "beforeend") return this.appendChild(element);
    if (position === "afterbegin") return this.prepend(element);
    if (position === "beforebegin") {
      this.before(element);
      return element;
    }
    if (position === "afterend") {
      this.after(element);
      return element;
    }
    return null;
  }

  public matches(selector: string): boolean {
    return queryAll(this.parentNode || this, selector).includes(this);
  }

  public closest(selector: string): Element | null {
    if (this.matches(selector)) return this;
    let parent: Element | null = this.parentNode;
    while (parent) {
      if (parent.matches(selector)) return parent;
      parent = parent.parentNode;
    }
    return null;
  }

  public get parentElement(): Element | null {
    return this.parentNode;
  }

  public getElementsByTagName(tag: string): Element[] {
    return queryAll(this, tag);
  }

  public click(): void {
    this.fire("click");
  }

  public insertBefore<T extends Element>(child: T, reference: Element | null): T {
    child.parentNode = this;
    const index = reference ? this.children.indexOf(reference) : -1;
    if (index >= 0) this.children.splice(index, 0, child);
    else this.children.push(child);
    return child;
  }

  public removeChild<T extends Element>(child: T): T {
    const index = this.children.indexOf(child);
    if (index >= 0) this.children.splice(index, 1);
    child.parentNode = null;
    return child;
  }

  public get childNodes(): Element[] {
    return this.children;
  }

  public get childElementCount(): number {
    return this.children.length;
  }

  public get options(): Element[] {
    return this.children.filter((child) => child.tagName === "OPTION");
  }

  public get selectedOptions(): Element[] {
    return this.options.filter((option) => option.selected);
  }

  public get selectedIndex(): number {
    return this.options.findIndex((option) => option.selected);
  }

  public get firstChild(): Element | null {
    return this.children[0] || null;
  }

  public get lastChild(): Element | null {
    return this.children[this.children.length - 1] || null;
  }

  public querySelector(selector: string): Element | null {
    return queryAll(this, selector)[0] || null;
  }

  public querySelectorAll(selector: string): Element[] {
    return queryAll(this, selector);
  }

  public getElementsByClassName(className: string): Element[] {
    return queryAll(this, `.${className}`);
  }

  public getBoundingClientRect(): Record<string, number> {
    return {
      width: this.clientWidth,
      height: this.clientHeight,
      left: 0,
      top: 0,
      right: this.clientWidth,
      bottom: this.clientHeight,
      x: 0,
      y: 0,
    };
  }

  public getContext(_kind?: string): any {
    return null;
  }

  public setPointerCapture(): void {}
  public releasePointerCapture(): void {}
  public focus(): void {}
  public blur(): void {}

  public get innerHTML(): string {
    return this._innerHTML;
  }

  public set innerHTML(value: string) {
    this._innerHTML = String(value);
    this.children = [];
    let parsed: any;
    try {
      parsed = parseDocument(this._innerHTML, { decodeEntities: true });
    } catch {
      return;
    }
    for (const node of parsed.children || []) {
      const element = htmlToElement(this.ownerDocument, node);
      if (element) this.appendChild(element);
    }
  }
}

export class CanvasRenderingContext2D {
  public canvas: CanvasElement;
  public fillStyle = "#000";
  public strokeStyle = "#000";
  public lineWidth = 1;
  public lineCap = "butt";
  public lineJoin = "miter";
  public globalAlpha = 1;

  public constructor(canvas: CanvasElement) {
    this.canvas = canvas;
  }

  public beginPath(): void {}
  public closePath(): void {}
  public moveTo(): void {}
  public lineTo(): void {}
  public arc(): void {}
  public rect(): void {}
  public roundRect(): void {}
  public fill(): void {}
  public stroke(): void {}
  public clip(): void {}
  public fillRect(): void {}
  public strokeRect(): void {}
  public clearRect(): void {}
  public save(): void {}
  public restore(): void {}
  public translate(): void {}
  public rotate(): void {}
  public scale(): void {}
  public drawImage(): void {}
  public putImageData(): void {}
  public setTransform(): void {}

  public createLinearGradient(): { addColorStop(): void } {
    return { addColorStop() {} };
  }

  public createRadialGradient(): { addColorStop(): void } {
    return { addColorStop() {} };
  }

  public createPattern(): Record<string, never> {
    return {};
  }

  public getImageData(_x: number, _y: number, width: number, height: number): {
    data: Uint8ClampedArray;
    width: number;
    height: number;
  } {
    return {
      data: new Uint8ClampedArray(Math.max(1, width * height * 4)),
      width,
      height,
    };
  }

  public measureText(): { width: number } {
    return { width: 0 };
  }
}

export class CanvasElement extends Element {
  public _ctx: CanvasRenderingContext2D | null = null;

  public constructor(ownerDocument: Document) {
    super("canvas", ownerDocument);
  }

  public override getContext(kind?: string): CanvasRenderingContext2D | null {
    if (kind === "2d") {
      if (!this._ctx) this._ctx = new CanvasRenderingContext2D(this);
      return this._ctx;
    }
    return null;
  }

  public toDataURL(): string {
    return "data:image/png;base64,";
  }
}

export class Document extends SimpleEventTarget {
  public documentElement: Element;
  public head: Element;
  public body: Element;
  public visibilityState = "visible";
  public hidden = false;
  public readyState = "complete";
  public __scriptLoader?: ScriptLoader;

  public constructor() {
    super();
    this.documentElement = new Element("html", this);
    this.head = new Element("head", this);
    this.body = new Element("body", this);
    this.documentElement.appendChild(this.head);
    this.documentElement.appendChild(this.body);
    const style = new Element("style", this);
    this.head.appendChild(style);
  }

  public createElement(tag: string): Element {
    if (String(tag).toLowerCase() === "canvas") return new CanvasElement(this);
    return new Element(tag, this);
  }

  public createTextNode(text: string): Element {
    const element = new Element("#text", this);
    element.textContent = String(text);
    return element;
  }

  public createDocumentFragment(): Element {
    return new Element("#document-fragment", this);
  }

  public getElementById(id: string): Element | null {
    const found = this.documentElement.querySelector(`#${id}`);
    return found;
  }

  public querySelector(selector: string): Element | null {
    return this.documentElement.querySelector(selector);
  }

  public querySelectorAll(selector: string): Element[] {
    return this.documentElement.querySelectorAll(selector);
  }

  public getElementsByTagName(tag: string): Element[] {
    return this.documentElement.querySelectorAll(tag);
  }

  public hasFocus(): boolean {
    return true;
  }

  public exitPointerLock(): void {}
}

export class WorkerShim extends SimpleEventTarget {
  public static readonly instances = new Set<WorkerShim>();

  public url: string;
  public onmessage: ((event: { data: unknown }) => void) | null = null;
  private readonly timer: ReturnType<typeof setInterval>;

  public constructor(url: string | URL) {
    super();
    this.url = String(url);
    WorkerShim.instances.add(this);
    this.timer = setInterval(() => {
      if (typeof this.onmessage === "function") this.onmessage({ data: 0 });
    }, 16);
  }

  public postMessage(): void {}

  public terminate(): void {
    clearInterval(this.timer);
    WorkerShim.instances.delete(this);
  }
}

export function terminateAllWorkers(): void {
  for (const worker of WorkerShim.instances) worker.terminate();
}

export interface BrowserGlobalsOptions {
  headless?: boolean;
  origin?: string;
  pathname?: string;
  search?: string;
  userAgent?: string;
  scriptLoader?: ScriptLoader;
}

export interface BrowserGlobals {
  window: AnyRecord;
  document: Document;
  location: AnyRecord;
  localStorage: AnyRecord;
  restore(): void;
}

export function createBrowserGlobals(options: BrowserGlobalsOptions = {}): BrowserGlobals {
  const headless = options.headless ?? true;
  const origin = options.origin ?? "http://localhost";
  const pathname = options.pathname ?? "/";
  const search = options.search ?? (headless ? "?headless=1" : "");
  const document = new Document();

  const location = {
    href: `${origin}${pathname}${search}`,
    protocol: new URL(origin).protocol,
    host: new URL(origin).host,
    hostname: new URL(origin).hostname,
    port: new URL(origin).port,
    pathname,
    search,
    hash: "",
    origin,
    assign(): void {},
    replace(): void {},
    reload(): void {},
    toString(): string {
      return this.href;
    },
  };

  const storage = new Map<string, string>();
  const localStorage = {
    getItem: (key: string): string | null => (storage.has(String(key)) ? storage.get(String(key)) ?? null : null),
    setItem: (key: string, value: string): void => {
      storage.set(String(key), String(value));
    },
    removeItem: (key: string): void => {
      storage.delete(String(key));
    },
    clear: (): void => storage.clear(),
    key: (index: number): string | null => [...storage.keys()][index] ?? null,
    get length(): number {
      return storage.size;
    },
  };

  const window: AnyRecord = new SimpleEventTarget();
  if (options.scriptLoader) document.__scriptLoader = options.scriptLoader;

  Object.assign(window, {
    document,
    location,
    navigator: {
      platform: "Linux",
      appVersion: "5.0 (X11)",
      userAgent: options.userAgent ?? "RosikBallEngine/0.1 (Node.js)",
      language: "en-US",
      languages: ["en-US", "en"],
      webdriver: false,
    },
    innerWidth: 1280,
    innerHeight: 720,
    outerWidth: 1280,
    outerHeight: 720,
    devicePixelRatio: 1,
    performance: globalThis.performance,
    crypto: globalThis.crypto,
    localStorage,
    sessionStorage: localStorage,
    scrollTo(): void {},
    scrollBy(): void {},
    open(): null {
      return null;
    },
    close(): void {},
    alert(): void {},
    confirm(): boolean {
      return false;
    },
    prompt(): null {
      return null;
    },
    getComputedStyle: (): { getPropertyValue(): string } => ({ getPropertyValue: () => "" }),
    matchMedia: (): AnyRecord => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    requestAnimationFrame: (callback: (time: number) => void): ReturnType<typeof setTimeout> =>
      setTimeout(() => callback(performance.now()), 16),
    cancelAnimationFrame: (id: ReturnType<typeof setTimeout>): void => clearTimeout(id),
    queueMicrotask: (callback: () => void): void => queueMicrotask(callback),
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    URL: globalThis.URL,
    URLSearchParams: globalThis.URLSearchParams,
    Blob: globalThis.Blob,
    File: globalThis.File,
    TextEncoder: globalThis.TextEncoder,
    TextDecoder: globalThis.TextDecoder,
    fetch: globalThis.fetch,
    AbortController: globalThis.AbortController,
    AbortSignal: globalThis.AbortSignal,
    Headers: globalThis.Headers,
    Request: globalThis.Request,
    Response: globalThis.Response,
    FormData: globalThis.FormData,
    WebSocket: globalThis.WebSocket,
    Worker: WorkerShim,
    Image: class Image extends Element {
      public constructor() {
        super("img", document);
      }
    },
    Audio: class Audio extends Element {
      public constructor() {
        super("audio", document);
      }
    },
    Option: class Option extends Element {
      public constructor(text = "", value = text, defaultSelected = false, selected = false) {
        super("option", document);
        this.text = text;
        this.value = value;
        this.defaultSelected = defaultSelected;
        this.selected = selected;
        this.textContent = text;
      }
    },
    HTMLElement: Element,
    HTMLCanvasElement: CanvasElement,
    CanvasRenderingContext2D,
    Element,
    Event: class Event {
      public type: string;
      public constructor(type: string) {
        this.type = type;
      }
    },
    CustomEvent: class CustomEvent {
      public type: string;
      public detail: unknown;
      public constructor(type: string, init: { detail?: unknown } = {}) {
        this.type = type;
        this.detail = init.detail;
      }
    },
    getSelection: (): AnyRecord => ({ removeAllRanges() {}, addRange() {}, toString: () => "" }),
    history: { replaceState() {}, pushState() {}, state: null },
    rosikball: undefined,
  });

  window.window = window;
  window.self = window;
  window.globalThis = window;
  window.top = window;
  window.parent = window;
  window.frames = window;

  const globals: Record<string, unknown> = {
    window,
    self: window,
    document,
    location,
    navigator: window.navigator,
    localStorage,
    sessionStorage: localStorage,
    performance: globalThis.performance,
    crypto: globalThis.crypto,
    requestAnimationFrame: window.requestAnimationFrame,
    cancelAnimationFrame: window.cancelAnimationFrame,
    Worker: WorkerShim,
    Image: window.Image,
    Audio: window.Audio,
    Option: window.Option,
    HTMLElement: Element,
    HTMLCanvasElement: CanvasElement,
    CanvasRenderingContext2D,
    Element,
    Event: window.Event,
    CustomEvent: window.CustomEvent,
    getComputedStyle: window.getComputedStyle,
    matchMedia: window.matchMedia,
    scrollTo: window.scrollTo,
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 1,
  };

  const previous = new Map<string, PropertyDescriptor | undefined>();
  for (const [key, value] of Object.entries(globals)) {
    previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    try {
      Object.defineProperty(globalThis, key, {
        value,
        configurable: true,
        writable: true,
        enumerable: false,
      });
    } catch {
      try {
        (globalThis as AnyRecord)[key] = value;
      } catch {
        // Some Node globals are non-writable getters; the window object still exposes them.
      }
    }
  }

  return {
    window,
    document,
    location,
    localStorage,
    restore(): void {
      storage.clear();
      for (const [key, descriptor] of previous) {
        try {
          if (descriptor) Object.defineProperty(globalThis, key, descriptor);
          else delete (globalThis as AnyRecord)[key];
        } catch {
          // Best-effort cleanup; a replaced global may be non-configurable.
        }
      }
    },
  };
}
