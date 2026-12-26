import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Icônes Bootstrap Icons (https://icons.getbootstrap.com), police servie par l'application (CSP « self »).
 * Les noms historiques de KIFAA sont conservés et traduits ici vers les noms Bootstrap Icons.
 */
const BI: Record<string, string> = {
  tick: 'check-lg',
  eye: 'eye-fill',
  eyeOff: 'eye-slash-fill',
  smartphone: 'phone-fill',
  search: 'search',
  scale: 'clipboard2-check-fill',
  key: 'key-fill',
  layers: 'layers-fill',
  play: 'play-circle-fill',
  fileText: 'file-earmark-text-fill',
  x: 'x-lg',
  globe: 'globe2',
  mapPin: 'geo-alt-fill',
  barChart: 'bar-chart-fill',
  trendUp: 'graph-up-arrow',
  monitor: 'display-fill',
  tablet: 'tablet-fill',
  download: 'download',
  users: 'people-fill',
  link: 'link-45deg',
  target: 'bullseye',
  pie: 'pie-chart-fill',
  paperclip: 'paperclip',
  upload: 'upload',
  trash: 'trash-fill',
  camera: 'camera-fill',
  lock: 'lock-fill',
  user: 'person-fill',
  building: 'building-fill',
  sun: 'sun-fill',
  moon: 'moon-fill',
  grid: 'grid-fill',
  receipt: 'receipt',
  cart: 'cart-fill',
  tag: 'tag-fill',
  rocket: 'rocket-takeoff-fill',
  zap: 'lightning-charge-fill',
  activity: 'heart-pulse-fill',
  wallet: 'wallet-fill',
  box: 'box-seam-fill',
  plane: 'airplane-fill',
  image: 'image-fill',
  truck: 'truck',
  shield: 'shield-fill-check',
  gift: 'gift-fill',
  settings: 'gear-fill',
  headphones: 'headset',
  message: 'chat-dots-fill',
  bell: 'bell-fill',
  chevronDown: 'chevron-down',
  chevronRight: 'chevron-right',
  arrowRight: 'arrow-right',
  arrowLeft: 'arrow-left',
  plus: 'plus-lg',
  arrowDownLeft: 'arrow-down-left',
  arrowUpRight: 'arrow-up-right',
  send: 'send-fill',
  store: 'shop',
  help: 'question-circle-fill',
  handshake: 'hand-thumbs-up-fill',
  check: 'check-circle-fill',
  clock: 'clock-fill',
  alert: 'exclamation-circle-fill',
  sparkle: 'stars',
  logout: 'box-arrow-right',
  menu: 'list',
  close: 'x-lg',
  idCard: 'person-vcard-fill',
  swap: 'arrow-left-right',
  more: 'three-dots'
};

@Component({
  selector: 'kf-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<i [class]="'bi bi-' + bi()" [style.font-size.px]="size()" aria-hidden="true"></i>`,
  styles: `:host { display: inline-flex; flex: none; align-items: center; justify-content: center; line-height: 1; }
    i { display: block; line-height: 1; }
    i::before { display: block; vertical-align: 0; }`
})
export class IconComponent {
  readonly name = input.required<string>();
  readonly size = input(20);
  /** Conservé pour compatibilité (les icônes Bootstrap ont une épaisseur fixe). */
  readonly stroke = input(1.8);
  readonly bi = computed(() => BI[this.name()] ?? this.name());
}
