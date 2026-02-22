"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getAdminToken } from "../_lib/adminAuth";
import styles from "./admin.module.css";

interface RequireAdminProps {
  children: React.ReactNode;
}

export default function RequireAdmin({ children }: RequireAdminProps) {
  const router = useRouter();
  const token = getAdminToken();

  useEffect(() => {
    if (!token) {
      router.replace("/admin/login");
    }
  }, [router, token]);

  if (!token) {
    return (
      <section className={styles.card} aria-live="polite">
        <p className={styles.statusMuted}>Checking admin session...</p>
      </section>
    );
  }

  return <>{children}</>;
}
