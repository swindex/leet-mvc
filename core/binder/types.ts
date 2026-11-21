import type { BaseComponent } from '../../components/BaseComponent';

/**
 * Result codes for directive/attribute execution
 */
export const enum EAttrResult {
  None = 0,
  NodeChanged = 1,
  SkipChildren = 2,
  NodeChangedSkipChildren = 3,
}

/**
 * Virtual DOM node - the core bookkeeping structure mapping real DOM nodes to reactive bindings
 */
export interface VDom {
  /** The real DOM element (HTMLElement, Text, Comment, or DocumentFragment) */
  elem: HTMLElement | Text | Comment | DocumentFragment | null;
  /** Optional DocumentFragment used during construction */
  fragment: DocumentFragment | null;
  /** Child vDom nodes */
  items: VDom[];
  /** Cached values for dirty-checking (keyed by attribute name) */
  values: Record<string, any>;
  /** Default/original values (e.g., original display style before [show] hides it) */
  valuesD: Record<string, any>;
  /** Getter functions for reactive attributes (keyed by attribute name) */
  getters: Record<string, Function>;
  /** Setter functions for two-way bound attributes */
  setters: Record<string, Function>;
  /** Caller functions for event handlers */
  callers: Record<string, Function>;
  /** Plain (non-reactive) attributes */
  plainAttrs: Record<string, string | null>;
  /** Factory function to build child items (used by directives like [if], [foreach]) */
  itemBuilder: ((inject: any) => VDom) | null;
  /** Reference to the context object (page or component) */
  context: any;
  /** Injected variables for the current scope (e.g., foreach item/index) */
  INJECT: any;
}

/**
 * Event callbacks that can be attached to bound elements
 */
export interface EventCallbacks {
  change: ((event: Event) => void) | null;
  focus: ((event: Event) => void) | null;
  input: ((event: Event) => void) | null;
  click: ((event: Event) => void) | null;
  blur?: ((event: Event) => void) | null;
  [key: string]: ((event: Event) => void) | null | undefined;
}

/**
 * Event received by onField* hooks. Target is the bound form element.
 */
export type FieldEvent = Event & { target: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement };

/**
 * Map of DOM event name -> hook method name, for events delivered to every two-way bound form element
 */
export const FIELD_HOOKS = {
  focus: 'onFieldFocus',
  blur: 'onFieldBlur',
  input: 'onFieldInput',
  change: 'onFieldChange',
  click: 'onFieldClick',
} as const;

/**
 * Optional hooks a page or component can implement to react to events of all its two-way bound form elements.
 * The bound model property is already updated when the hook is called. Return a truthy value to force a repaint.
 */
export interface FieldHooks {
  /**
   * ***Override***
   * Called when any two-way bound form element (`bind`, `[bind]`, `[(prop)]`) receives focus.
   * @param {FieldEvent} ev focus event; `ev.target` is the focused element
   * @returns truthy value to force a repaint of the element's parent
   * @example
   * onFieldFocus(ev: FieldEvent) {
   *   this.activeField = ev.target.name;
   * }
   */
  onFieldFocus?(ev: FieldEvent): unknown;

  /**
   * ***Override***
   * Called when any two-way bound form element loses focus.
   * @param {FieldEvent} ev blur event; `ev.target` is the element that lost focus
   * @returns truthy value to force a repaint of the element's parent
   * @example
   * onFieldBlur(ev: FieldEvent) {
   *   this.activeField = null;
   * }
   */
  onFieldBlur?(ev: FieldEvent): unknown;

  /**
   * ***Override***
   * Called on every keystroke in a two-way bound text-like element
   * (text, password, email, number, search, textarea, etc.).
   * Not fired for checkboxes, radios or selects; use onFieldChange for those.
   * The bound model property is already updated when this is called, but the UI is not re-rendered.
   * @param {FieldEvent} ev input event; `ev.target` is the edited element
   * @returns truthy value to force a repaint of the element's parent
   * @example
   * onFieldInput(ev: FieldEvent) {
   *   this.lastEdited = ev.target.name;
   * }
   */
  onFieldInput?(ev: FieldEvent): unknown;

  /**
   * ***Override***
   * Called when the value of any two-way bound form element is committed
   * (text field blurred after editing, checkbox/radio toggled, select option picked).
   * The bound model property is already updated when this is called.
   * @param {FieldEvent} ev change event; `ev.target` is the changed element
   * @returns truthy value to force a repaint of the element's parent
   * @example
   * onFieldChange(ev: FieldEvent) {
   *   this.recalculateTotals();
   * }
   */
  onFieldChange?(ev: FieldEvent): unknown;

  /**
   * ***Override***
   * Called when any two-way bound form element is clicked.
   * @param {FieldEvent} ev click event; `ev.target` is the clicked element
   * @returns truthy value to force a repaint of the element's parent
   * @example
   * onFieldClick(ev: FieldEvent) {
   *   this.lastClicked = ev.target.name;
   * }
   */
  onFieldClick?(ev: FieldEvent): unknown;
}

/**
 * Collect implemented onField* hooks of the context into an event callback map for Binder.bindElements
 */
export function collectFieldHooks(context: any): Partial<EventCallbacks> {
  const callbacks: Partial<EventCallbacks> = {};
  for (const evName in FIELD_HOOKS) {
    const hook = context[FIELD_HOOKS[evName as keyof typeof FIELD_HOOKS]];
    if (typeof hook === 'function') {
      callbacks[evName] = hook;
    }
  }
  return callbacks;
}

/**
 * Reactivity type parsed from attribute name syntax
 */
export interface ReactivityType {
  /** 'get' for [], 'get-set' for [()] or bind, 'call' for (), null for plain */
  type: 'get' | 'get-set' | 'call' | null;
  /** The actual attribute key without brackets/parens */
  key: string;
}

/**
 * Parsed [foreach] expression parts
 */
export interface ForeachParts {
  data: string | null;
  index: string;
  item: string;
  where: string | null;
}

/**
 * IR node - intermediate representation produced by the template parser
 */
export interface IRNode {
  type: 'element' | 'text' | 'managed';
  tag?: string;
  /** Reactive and plain attributes */
  attributes: Record<string, string>;
  /** If this is a directive wrapper, contains the directive attribute info */
  directive?: { key: string; expression: string };
  /** Child IR nodes */
  children: IRNode[];
  /** For text nodes: the text content (null if it's a bound text node) */
  textContent?: string;
  /** For bound text nodes: the bind expression */
  bindExpression?: string;
}

/**
 * Context passed to directive handlers, providing access to binder internals
 */
export interface DirectiveContext {
  /** The binder instance */
  binder: any;
  /** Execute an attribute handler */
  executeAttribute: (attribute: string, on: VDom, inject: any) => EAttrResult;
  /** Walk and update a vDom subtree */
  checkVDomNode: (on: VDom, inject: any) => EAttrResult;
  /** Create items from an itemBuilder */
  vDomCreateItems: (on: VDom, inject: any) => void;
  /** Create a getter function from an expression */
  createGetter: (expression: string, inject: any, key: string) => Function;
  /** Insert vDom element after a reference node */
  insertVDomElementAfter: (vdom: VDom, referenceNode: Node) => void;
  /** Insert vDom items after a reference node */
  insertVDomItemsAfter: (items: VDom[], referenceNode: Node) => void;
  /** Remove vDom items from the DOM */
  removeVDomItems: (items: VDom[], keepEvents?: boolean) => void;
  /** Remove a single element from the DOM */
  removeElement: (elem: Node, keepEvents?: boolean) => void;
  /** Update a bound HTML element's displayed value */
  updateBoundElement: (elem: any, value: any) => void;
  /** Update the context property from a form element's current value */
  updateBoundContextProperty: (elem: any, skipUpdate?: boolean) => void;
  /** Parse a template and execute it, returning a VDom tree */
  parseAndExecute: (template: string, inject: any) => VDom;
  /** Create and execute a getter for a dynamic attribute value on a specific element */
  getFormatExpression: (elem: any, attrName: string, attrValue: string) => any;
  /** The context object (page or component instance) */
  context: any;
  /** Injected variables at the binder level */
  injectVars: Record<string, any>;
  /** Event callbacks */
  eventCallbacks: EventCallbacks;
}

/**
 * Signature for a directive handler function
 */
export type DirectiveHandler = (on: VDom, inject: any, ctx: DirectiveContext) => EAttrResult | void;

/**
 * Factory function to create a properly initialized VDom node
 */
export function createVDomNode(overrides: Partial<VDom> = {}): VDom {
  return {
    elem: null,
    fragment: null,
    items: [],
    values: {},
    valuesD: {},
    getters: {},
    setters: {},
    callers: {},
    plainAttrs: {},
    itemBuilder: null,
    context: null,
    INJECT: null,
    ...overrides,
  };
}