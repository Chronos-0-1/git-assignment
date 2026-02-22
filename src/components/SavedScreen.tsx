import { useCallback, useEffect, useState } from "react";
import { listSavedArticles, removeSavedArticle } from "../offline/offlineStore";
import { useOnlineStatus } from "../lib/network";
import { SmartImage } from "./SmartImage";

interface SavedScreenItem {
  slug: string;
  title: string;
  dek?: string;
  magazineSlug?: string;
  savedAt: number;
  cover?: {
    url: string;
    alt?: string;
  };
}

interface SavedScreenProps {
  onOpenArticle: (slug: string) => void;
}

function formatSavedAt(timestamp: number) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function SavedScreen({ onOpenArticle }: SavedScreenProps) {
  const [items, setItems] = useState<SavedScreenItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionPendingSlug, setActionPendingSlug] = useState<string | null>(null);
  const isOnline = useOnlineStatus();

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const records = await listSavedArticles();
      setItems(records);
    } catch {
      setError("저장된 글 목록을 불러오지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const handleRemove = async (slug: string) => {
    setActionPendingSlug(slug);
    setError(null);

    try {
      await removeSavedArticle(slug);
      const nextItems = await listSavedArticles();
      setItems(nextItems);
    } catch {
      setError("저장 해제를 완료하지 못했습니다.");
    } finally {
      setActionPendingSlug(null);
    }
  };

  return (
    <div className="px-6 pb-24 pt-6">
      <div className="flex items-center justify-between">
        <h1 className="font-['Cinzel:Regular',sans-serif] text-[24px] text-white">Saved</h1>
        <span className="text-[11px] text-white/55">{items.length} items</span>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <span
          className={`rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] ${
            isOnline ? "border-emerald-400/40 text-emerald-300/80" : "border-amber-400/40 text-amber-300/80"
          }`}
        >
          {isOnline ? "online" : "offline"}
        </span>
        <p className="text-[11px] text-white/50">
          저장된 글은 오프라인에서도 열람할 수 있습니다.
        </p>
      </div>

      {loading ? (
        <p className="mt-6 text-[12px] text-white/60">Loading...</p>
      ) : null}

      {error ? (
        <p className="mt-6 text-[12px] text-red-300/90">{error}</p>
      ) : null}

      {!loading && !error && items.length === 0 ? (
        <div className="mt-8 rounded-[10px] border border-white/10 bg-white/[0.02] p-4">
          <p className="text-[13px] text-white/80">저장된 글이 없습니다.</p>
          <p className="mt-2 text-[12px] text-white/55">
            아티클 상세에서 저장 버튼을 눌러 오프라인 라이브러리를 만들어보세요.
          </p>
        </div>
      ) : null}

      <div className="mt-6 space-y-3">
        {items.map((item) => (
          <article
            key={item.slug}
            className="rounded-[10px] border border-white/10 bg-white/[0.02] p-3"
          >
            <button
              type="button"
              onClick={() => onOpenArticle(item.slug)}
              className="flex w-full items-start gap-3 text-left"
              aria-label={`${item.title} 열기`}
            >
              {item.cover?.url ? (
                <SmartImage
                  src={item.cover.url}
                  alt={item.cover.alt ?? item.title}
                  width={84}
                  height={84}
                  preferOffline
                  className="h-[84px] w-[84px] flex-shrink-0 rounded-[6px] bg-black/25 object-cover"
                />
              ) : (
                <div className="h-[84px] w-[84px] flex-shrink-0 rounded-[6px] bg-white/5" />
              )}

              <div className="min-w-0">
                <p className="font-['Cinzel:Regular',sans-serif] text-[18px] leading-[22px] text-white">
                  {item.title}
                </p>
                <p className="mt-1 text-[11px] text-white/50">
                  저장일 {formatSavedAt(item.savedAt)}
                  {item.magazineSlug ? ` · ${item.magazineSlug}` : ""}
                </p>
                {item.dek ? (
                  <p className="mt-2 text-[12px] leading-[18px] text-white/70">{item.dek}</p>
                ) : null}
              </div>
            </button>

            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  void handleRemove(item.slug);
                }}
                disabled={actionPendingSlug === item.slug}
                className="rounded-[8px] border border-white/20 px-3 py-1.5 text-[11px] text-white/75 disabled:opacity-60"
                aria-label={`${item.title} 저장 해제`}
              >
                {actionPendingSlug === item.slug ? "처리 중" : "저장 해제"}
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
