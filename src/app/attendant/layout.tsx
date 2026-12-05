import type { ReactNode } from "react";
import type { Metadata } from "next";
import { AttendantFrame } from "@/features/attendant/AttendantFrame";

export const metadata: Metadata = { title: { default: "Attendant app", template: "%s · Attendant app" } };
export default function AttendantLayout({ children }: { children: ReactNode }) { return <AttendantFrame>{children}</AttendantFrame>; }
