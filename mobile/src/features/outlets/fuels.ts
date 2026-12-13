export const FUEL_CODES = [
  "petrol",
  "diesel",
  "cng",
  "ev",
  "premium_petrol",
  "premium_diesel",
] as const;

export type FuelCode = (typeof FUEL_CODES)[number];

export const FUEL_NAMES: Record<FuelCode, string> = {
  petrol: "Petrol",
  diesel: "Diesel",
  cng: "CNG",
  ev: "EV charging",
  premium_petrol: "Premium Petrol",
  premium_diesel: "Premium Diesel",
};
