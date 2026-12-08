"use client";

import { usePathname } from "next/navigation";
import CookieConsent from "./cookie-consent";
import SiteFooter from "./site-footer";
import SiteHeader from "./site-header";

export default function SiteShell({ children }) {
  const pathname = usePathname();
  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin/");

  if (isAdmin) return children;

  return (
    <>
      <SiteHeader />
      {children}
      <SiteFooter />
      <CookieConsent />
    </>
  );
}
