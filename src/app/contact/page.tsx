import type { Metadata } from "next";
import { InfoPage } from "@/components/ui/InfoPage";

export const metadata: Metadata = { title: "Contact" };

export default function Page() {
  return (
    <InfoPage kicker="Contact" title="Contact">
      <p className="lead">[PLACEHOLDER] The Contact content has not been supplied yet. It will be published here once Sir provides the approved text.</p>
    </InfoPage>
  );
}
