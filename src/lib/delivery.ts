// Delivery status enum values — MUST match Postgres delivery_status_enum exactly.
// Source of truth: database schema document.
// NOTE: "Picked Up" (not "Parcel Picked Up") matches the DB enum and rider API.
// NOTE: "Out for Delivery" (not "Out For Delivery") matches the DB enum.
export const DELIVERY_STATUSES = [
  "Order Created",
  "Pickup Assigned",
  "Picked Up",
  "In Transit",
  "Out for Delivery",
  "Delivered",
] as const;

export const CANCELLED_STATUS = "Cancelled" as const;

export const ALL_DELIVERY_STATUSES = [
  ...DELIVERY_STATUSES,
  CANCELLED_STATUS,
] as const;

export type DeliveryStatus = (typeof ALL_DELIVERY_STATUSES)[number];

export const STATUS_LABELS: Record<DeliveryStatus, string> = {
  "Order Created":    "Order Created",
  "Pickup Assigned":  "Rider Assigned",
  "Picked Up":        "Picked Up",
  "In Transit":       "In Transit",
  "Out for Delivery": "Out for Delivery",
  "Delivered":        "Delivered",
  "Cancelled":        "Cancelled",
};

export const PARCEL_TYPES = [
  "Document",
  "Small Package",
  "Medium Package",
  "Large Package",
  "Fragile",
  "Other",
] as const;

export function statusIndex(status: string): number {
  return (DELIVERY_STATUSES as readonly string[]).indexOf(status);
}

export function statusLabel(status: string): string {
  return STATUS_LABELS[status as DeliveryStatus] ?? status;
}

export function isCancelled(status: string): boolean {
  return status === CANCELLED_STATUS;
}

export function isDelivered(status: string): boolean {
  return status === "Delivered";
}

export function statusColor(status: string): string {
  switch (status) {
    case "Cancelled":
      return "bg-destructive/15 text-destructive";
    case "Delivered":
      return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400";
    case "Order Created":
      return "bg-muted text-muted-foreground";
    case "Pickup Assigned":
      return "bg-amber-500/15 text-amber-700 dark:text-amber-400";
    case "Picked Up":
    case "In Transit":
    case "Out for Delivery":
      return "bg-primary/15 text-primary";
    default:
      return "bg-muted text-muted-foreground";
  }
}

// Status transitions allowed for riders (from → to)
export const RIDER_STATUS_TRANSITIONS: Partial<Record<DeliveryStatus, DeliveryStatus>> = {
  "Picked Up":        "In Transit",
  "In Transit":       "Out for Delivery",
};
