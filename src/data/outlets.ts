import type { Outlet } from "@/types/domain";

export const OUTLETS: Outlet[] = [
  {
    id: "highway",
    label: "Highway Outlet",
    name: "Highway Outlet · NH-48, Gurugram",
    address: "NH-48, Sector 37, Gurugram, Haryana 122001",
    city: "Gurugram",
    hours: "Open · 24 hours",
    open: true,
    fuels: ["petrol", "diesel"],
    summaryLive: "Highway Outlet is live on Saarthi and every document is verified.",
  },
  {
    id: "city",
    label: "City Outlet",
    name: "City Outlet · Pune",
    address: "Baner Road, Pune, Maharashtra 411045",
    city: "Pune",
    hours: "Open · 6 am – 11 pm",
    open: true,
    fuels: ["petrol", "diesel", "cng"],
    summaryLive: "City Outlet is live on Saarthi.",
  },
];

export const FUEL_NAMES = {
  petrol: "Petrol",
  diesel: "Diesel",
  cng: "CNG",
  ev: "EV charging",
  premium_petrol: "Premium Petrol",
  premium_diesel: "Premium Diesel",
} as const;
