// Delivery pricing — keep it simple and transparent.
// Base fare + per-kg + parcel-type surcharge. All amounts in INR.
import type { PARCEL_TYPES } from "./delivery";

const BASE_FARE_INR = 50;
const PER_KG_INR = 10;

const PARCEL_SURCHARGE_INR: Record<(typeof PARCEL_TYPES)[number], number> = {
  Document: 0,
  "Small Package": 20,
  "Medium Package": 40,
  "Large Package": 80,
  Fragile: 60,
  Other: 30,
};

export function calculateDeliveryFareINR(
  parcelType: string,
  weightKg: number | null,
): number {
  const w = weightKg && weightKg > 0 ? weightKg : 1;
  const surcharge =
    PARCEL_SURCHARGE_INR[parcelType as (typeof PARCEL_TYPES)[number]] ?? 30;
  const total = BASE_FARE_INR + Math.ceil(w) * PER_KG_INR + surcharge;
  return total;
}

// Convert INR rupees to paise for Razorpay.
export function rupeesToPaise(inr: number): number {
  return Math.round(inr * 100);
}
