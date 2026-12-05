import type { Ticket } from "@/types/domain";

export const TICKETS: Ticket[] = [
  { id: "t1", outletId: "highway", title: "Dispenser 2 · Nozzle 3", note: "Leak reported by Suresh P.", status: "In progress" },
  { id: "t2", outletId: "highway", title: "Air compressor", note: "Quarterly service booked for Friday", status: "Scheduled" },
  { id: "t3", outletId: "highway", title: "Canopy light, bay 1", note: "Closed yesterday with a photo", status: "Closed" },
  { id: "t4", outletId: "city", title: "Dispenser 1 display", note: "Flickering, reported by Vikram J.", status: "Open" },
  { id: "t5", outletId: "city", title: "CNG compressor", note: "Service visit booked", status: "Scheduled" },
  { id: "t6", outletId: "city", title: "Washroom tap", note: "Closed with a photo", status: "Closed" },
];
