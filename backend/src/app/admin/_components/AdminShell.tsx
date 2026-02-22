"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { clearAdminToken } from "../_lib/adminAuth";
import styles from "./admin.module.css";

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/articles", label: "Articles" },
  { href: "/admin/magazines", label: "Magazines" },
  { href: "/admin/assets", label: "Assets" },
  { href: "/admin/ops", label: "Ops" },
];

interface AdminShellProps {
  children: React.ReactNode;
}

function isActivePath(pathname: string, href: string) {
  if (href === "/admin") {
    return pathname === "/admin";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function AdminShell({ children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const isLoginPage = pathname === "/admin/login";

  const handleLogout = () => {
    clearAdminToken();
    router.replace("/admin/login");
  };

  if (isLoginPage) {
    return <main className={styles.loginShell}>{children}</main>;
  }

  return (
    <div className={styles.shell}>
      <header className={styles.nav}>
        <div className={styles.navInner}>
          <div className={styles.brand}>ARTE Admin Console</div>
          <nav className={styles.navLinks} aria-label="Admin Navigation">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`${styles.link} ${isActivePath(pathname, item.href) ? styles.linkActive : ""}`}
              >
                {item.label}
              </Link>
            ))}
            <button
              type="button"
              aria-label="Logout from admin console"
              className={styles.logoutButton}
              onClick={handleLogout}
            >
              Logout
            </button>
          </nav>
        </div>
      </header>
      <main className={styles.content}>{children}</main>
    </div>
  );
}

