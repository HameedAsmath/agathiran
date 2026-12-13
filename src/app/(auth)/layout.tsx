import { SiteHeader } from "@/components/layout/site-header";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main
        id="main"
        tabIndex={-1}
        className="flex flex-1 items-start justify-center bg-[radial-gradient(ellipse_at_top,var(--color-primary-soft),transparent_55%)] px-4 py-10 outline-none sm:py-16"
      >
        <div className="w-full max-w-md">{children}</div>
      </main>
    </>
  );
}
