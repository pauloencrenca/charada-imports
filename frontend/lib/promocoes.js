// Promoções: iguais às da API (backend/src/app/checkout.app.js), que é quem aplica de verdade no pedido.
export const PIX_DISCOUNT_PERCENT = 5;
export const FREE_SHIPPING_MIN_CENTS = 49900;
export const pixDiscountCents = (subtotalCents) => Math.round((subtotalCents * PIX_DISCOUNT_PERCENT) / 100);
