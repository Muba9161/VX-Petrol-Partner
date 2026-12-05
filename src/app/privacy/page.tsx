import type { Metadata } from "next";
import { InfoPage } from "@/components/ui/InfoPage";

export const metadata: Metadata = { title: "Privacy" };

export default function Page() {
  return (
    <InfoPage kicker="Legal" title="Privacy">
      <p className="lead">[PLACEHOLDER] The Privacy content has not been supplied yet. It will be published here once Sir provides the approved text.</p>
    </InfoPage>
  );
}
