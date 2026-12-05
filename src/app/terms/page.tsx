import type { Metadata } from "next";
import { InfoPage } from "@/components/ui/InfoPage";

export const metadata: Metadata = { title: "Terms" };

export default function Page() {
  return (
    <InfoPage kicker="Legal" title="Terms">
      <p className="lead">[PLACEHOLDER] The Terms content has not been supplied yet. It will be published here once Sir provides the approved text.</p>
    </InfoPage>
  );
}
