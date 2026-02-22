import { FormEvent, useState } from "react";

interface AdminLoginScreenProps {
  loading: boolean;
  error: string | null;
  onSubmitToken: (token: string) => Promise<void>;
}

export function AdminLoginScreen({
  loading,
  error,
  onSubmitToken,
}: AdminLoginScreenProps) {
  const [tokenInput, setTokenInput] = useState("");

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    await onSubmitToken(tokenInput);
  };

  return (
    <section className="admin-login">
      <h1>ARTE Admin Portal</h1>
      <p className="admin-muted">
        관리자 API 키를 입력하면 서버에서 짧은 수명의 admin session token으로 교환합니다.
        session token은 브라우저 sessionStorage에만 저장되며 탭을 닫으면 제거됩니다.
      </p>
      <form className="admin-login-form" onSubmit={(event) => void handleSubmit(event)}>
        <label htmlFor="admin-token-input">Admin API Key</label>
        <input
          id="admin-token-input"
          name="admin-token"
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={tokenInput}
          onChange={(event) => setTokenInput(event.target.value)}
          placeholder="ADMIN_API_KEY 값을 입력"
          aria-label="Admin API key input"
        />
        <button type="submit" disabled={loading || tokenInput.trim().length === 0} aria-label="Exchange admin key">
          {loading ? "교환 중..." : "Exchange & Continue"}
        </button>
      </form>
      {error ? <p className="admin-error">{error}</p> : null}
      <p className="admin-muted admin-login-note">
        운영 환경에서는 Admin Portal 배포 경로를 Basic Auth, VPN, IP Allowlist 등으로
        보호하세요.
      </p>
    </section>
  );
}
