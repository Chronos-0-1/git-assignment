"use client";

import Link from "next/link";
import RequireAdmin from "./_components/RequireAdmin";
import styles from "./_components/admin.module.css";

const DASHBOARD_ITEMS = [
  {
    href: "/admin/articles",
    title: "Articles",
    description: "Create, edit, publish, schedule, and archive articles.",
  },
  {
    href: "/admin/magazines",
    title: "Magazines",
    description: "Update magazine metadata and curation sections.",
  },
  {
    href: "/admin/assets",
    title: "Assets",
    description: "Upload images and manage media metadata.",
  },
  {
    href: "/admin/ops",
    title: "Ops",
    description: "Run publish tick and inspect webhook/ops health.",
  },
];

export default function AdminDashboardPage() {
  return (
    <RequireAdmin>
      <section className={styles.stack}>
        <header>
          <h1 className={styles.title}>Dashboard</h1>
          <p className={styles.subtitle}>
            Minimal operations dashboard for backend admin tasks.
          </p>
        </header>

        <div className={styles.grid}>
          {DASHBOARD_ITEMS.map((item) => (
            <Link key={item.href} href={item.href} className={styles.card}>
              <h2>{item.title}</h2>
              <p className={styles.statusMuted}>{item.description}</p>
            </Link>
          ))}
        </div>
      </section>
    </RequireAdmin>
  );
}

