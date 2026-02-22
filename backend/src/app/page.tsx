export default function Home() {
  const frontendOrigin = process.env.PUBLIC_WEB_ORIGIN || "http://localhost:3200";
  const frontendUrl = frontendOrigin.replace(/\/$/, "");
  const adminUrl = `${frontendUrl}/admin`;

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-950 px-6 text-zinc-100">
      <main className="w-full max-w-2xl rounded-xl border border-zinc-800 bg-zinc-900 p-8">
        <h1 className="text-2xl font-semibold">ARTE Backend API</h1>
        <p className="mt-3 text-sm text-zinc-300">
          이 주소는 백엔드 서버입니다. 프론트 앱/관리자는 아래 URL로 접속하세요.
        </p>
        <div className="mt-6 space-y-3 text-sm">
          <p>
            Frontend:{" "}
            <a className="text-blue-300 underline" href={frontendUrl}>
              {frontendUrl}
            </a>
          </p>
          <p>
            Admin:{" "}
            <a className="text-blue-300 underline" href={adminUrl}>
              {adminUrl}
            </a>
          </p>
          <p>
            Health:{" "}
            <a className="text-blue-300 underline" href="/api/health">
              /api/health
            </a>
          </p>
        </div>
      </main>
    </div>
  );
}
