import { NotFoundContent } from "@/components/layout/not-found-content";

/** Unknown URLs (no site layout around it), so this page provides the main landmark. */
export default function NotFound() {
  return (
    <main id="main" className="flex flex-1 flex-col">
      <NotFoundContent />
    </main>
  );
}
