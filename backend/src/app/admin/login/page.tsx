"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  getAdminToken,
  setAdminToken,
  clearAdminToken,
  normalizeAdminTokenInput,
} from "../_lib/adminAuth";
import { adminFetch, formatAdminError } from "../_lib/adminFetch";
import styles from "../_components/admin.module.css";

export default function AdminLoginPage() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    const existingToken = getAdminToken();
    if (existingToken) {
      router.replace("/admin");
    }
  }, [router]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = normalizeAdminTokenInput(token);
    if (!normalized) {
      setErrorMessage("API key is required. (영문/숫자 키만 입력하세요)");
      return;
    }

    setSubmitting(true);
    setErrorMessage("");
    setAdminToken(normalized);

    try {
      await adminFetch<{ data: unknown }>("/api/admin/ops/summary");
      router.replace("/admin");
    } catch (error) {
      clearAdminToken();
      setErrorMessage(formatAdminError(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className={`${styles.card} ${styles.loginCard}`}>
      <h1 className={styles.title}>Admin Login</h1>
      <p className={styles.subtitle}>
        Enter an Admin/Editor API key. The key is stored in sessionStorage only.
      </p>

      <form className={styles.stack} onSubmit={handleSubmit}>
        <div className={styles.fieldGroup}>
          <label htmlFor="admin-api-key" className={styles.label}>
            API Key
          </label>
          <input
            id="admin-api-key"
            type="password"
            autoComplete="off"
            className={styles.input}
            value={token}
            onChange={(event) => setToken(event.target.value)}
            placeholder="Enter admin or editor key"
            aria-label="Admin API key"
          />
        </div>

        <button
          type="submit"
          className={styles.button}
          disabled={submitting}
          aria-label="Validate admin key and continue"
        >
          {submitting ? "Validating..." : "Save & Continue"}
        </button>
      </form>

      {errorMessage ? (
        <p className={styles.statusError} role="alert">
          {errorMessage}
        </p>
      ) : null}

      <p className={styles.small}>
        For production, use HTTPS and additional network controls such as IP allowlist or VPN.
      </p>
    </section>
  );
}
