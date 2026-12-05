"use client";

import Image from "next/image";
import { useState } from "react";
import { Freshness, SegmentedAvailability } from "@/components/ui/FuelControl";
import type { AvailabilityStatus } from "@/types/domain";

interface DemoFuel { name: string; status: AvailabilityStatus; minutes: number }
const INITIAL: DemoFuel[] = [
  { name: "Petrol", status: "available", minutes: 3 },
  { name: "Diesel", status: "limited", minutes: 26 },
];

/** Website demo of the availability control, using the same freshness wording as the portal. */
export function AvailabilityTile() {
  const [fuels, setFuels] = useState(INITIAL);
  const pick = (name: string, status: AvailabilityStatus) =>
    setFuels((prev) => prev.map((f) => (f.name === name ? { ...f, status, minutes: 0 } : f)));

  return (
    <article className="glass lift span-2 flex flex-col overflow-hidden rounded-tile">
      <div className="relative h-[120px]">
        <Image src="/assets/nozzle-car.jpg" alt="Fuel nozzle in a car's tank" fill sizes="(max-width: 980px) 100vw, 400px" className="photo" />
        <div className="fade-bottom-strong" />
      </div>
      <div className="flex flex-col gap-3.5 p-6">
        <span className="kicker">Fuel availability</span>
        <h3 className="h2">Status drivers can trust.</h3>
        {fuels.map((f) => (
          <div key={f.name} className="flex flex-col gap-2">
            <span className="text-ui font-semibold">{f.name}</span>
            <SegmentedAvailability name={f.name} value={f.status} onPick={(s) => pick(f.name, s)} />
            <Freshness compact minutes={f.minutes} />
          </div>
        ))}
        <p className="meta">Reports older than an hour are labelled unconfirmed — never shown as live stock.</p>
      </div>
    </article>
  );
}
