export const ORDER_STATUS = {
  pending: "En attente", confirmed: "Confirmée", preparing: "En préparation", shipped: "Expédiée",
  delivered: "Livrée", cancelled: "Annulée", refunded: "Remboursée",
} as const;
export type OrderStatus = keyof typeof ORDER_STATUS;
/** Présentation simplifiée dans le gestionnaire. Le statut précis reste en base et dans l'historique. */
export const GROUPS = { todo: "À traiter", done: "Livrée", closed: "Annulée" } as const;
export type Group = keyof typeof GROUPS;
export const groupOf = (s: string): Group => (s === "delivered" ? "done" : s === "cancelled" || s === "refunded" ? "closed" : "todo");
export const IN_GROUP: Record<Group, OrderStatus[]> = { todo: ["pending", "confirmed", "preparing", "shipped"], done: ["delivered"], closed: ["cancelled", "refunded"] };
/** Transitions autorisées. « Remboursée » exige un paiement reçu. */
export const NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["confirmed", "delivered", "cancelled"], confirmed: ["preparing", "shipped", "delivered", "cancelled"], preparing: ["shipped", "delivered", "cancelled"],
  shipped: ["delivered", "cancelled"], delivered: ["refunded"], cancelled: ["refunded"], refunded: [],
};
export const PAYMENT_STATUS = { unpaid: "Non payée", pending: "En cours", paid: "Payée", failed: "Échouée", refunded: "Remboursée" } as const;
export type PaymentStatus = keyof typeof PAYMENT_STATUS;
export const DELIVERY_STATUS = { to_assign: "À attribuer", assigned: "Livreur attribué", in_transit: "En route", delivered: "Remise au client", failed: "Échec de livraison" } as const;
export type DeliveryStatus = keyof typeof DELIVERY_STATUS;
