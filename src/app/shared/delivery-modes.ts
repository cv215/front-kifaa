/** Modes de livraison proposés (le livreur partenaire n'est pas encore ouvert) et leur icône. */
export const DELIVERY_MODES = ['SUPPLIER_DELIVERY', 'HAND_DELIVERY', 'SHIPPING', 'IMPORT'];
export const DELIVERY_ICONS: Record<string, string> = {
  SUPPLIER_DELIVERY: 'truck', HAND_DELIVERY: 'handshake', SHIPPING: 'box', IMPORT: 'plane'
};
