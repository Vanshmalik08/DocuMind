import { Link } from "react-router-dom";
import { usePageTitle } from "../hooks/usePageTitle";
import { PageContainer } from "../components/Page";

export function NotFoundPage() {
  usePageTitle("Page not found");
  return (
    <PageContainer>
      <div className="max-w-md py-10">
        <p className="font-serif text-[4rem] leading-none text-ink-soft">404</p>
        <h1 className="mt-3 text-[1.75rem]">We can&apos;t find that page</h1>
        <p className="mt-2 text-mute">The link may be old or mistyped. Head back to your dashboard or your documents.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link to="/" className="btn btn-primary">
            Go to dashboard
          </Link>
          <Link to="/documents" className="btn btn-secondary">
            Open documents
          </Link>
        </div>
      </div>
    </PageContainer>
  );
}
