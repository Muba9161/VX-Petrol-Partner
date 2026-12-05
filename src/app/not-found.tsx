import { InfoPage } from "@/components/ui/InfoPage";
import { ButtonLink } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <InfoPage kicker="Error 404" title="We could not find that page.">
      <p className="lead">The link may be old, or the page may have moved. Head back to the website or open your owner portal.</p>
      <div className="flex flex-wrap gap-3"><ButtonLink href="/" variant="primary">Back to website</ButtonLink><ButtonLink href="/portal">Owner portal</ButtonLink></div>
    </InfoPage>
  );
}
