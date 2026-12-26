/** Types minimaux du JavaScript Bootstrap 5 utilisé par le site (le paquet ne fournit pas ses propres types). */
declare module 'bootstrap' {
  export class Tooltip {
    constructor(element: Element, options?: Record<string, unknown>);
    dispose(): void;
  }
  export class Tab {
    static getOrCreateInstance(element: Element): Tab;
    show(): void;
  }
}
