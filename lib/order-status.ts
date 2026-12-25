export const ORDER_STATUS = {
  pending: "En attente", confirmed: "Confirmée", preparing: "En préparation", shipped: "Expédiée",
  delivered: "Livrée", cancelled: "Annulée", refunded: "Remboursée",
} as const;
export type OrderStatus = keyof typeof ORDER_STATUS;
/** Transitions autorisées. « Remboursée » exige un paiement reçu. */
export const NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["confirmed", "cancelled"], confirmed: ["preparing", "shipped", "cancelled"], preparing: ["shipped", "cancelled"],
  shipped: ["delivered", "cancelled"], delivered: ["refunded"], cancelled: ["refunded"], refunded: [],
};
export const PAYMENT_STATUS = { unpaid: "Non payée", pending: "En cours", paid: "Payée", failed: "Échouée", refunded: "Remboursée" } as const;
export type PaymentStatus = keyof typeof PAYMENT_STATUS;
export const DELIVERY_STATUS = { to_assign: "À attribuer", assigned: "Livreur attribué", in_transit: "En route", delivered: "Remise au client", failed: "Échec de livraison" } as const;
export type DeliveryStatus = keyof typeof DELIVERY_STATUS;
