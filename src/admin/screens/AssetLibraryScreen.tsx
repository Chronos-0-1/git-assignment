import { useCallback, useEffect, useState } from "react";
import { resolveRenderableAssetUrl } from "../../lib/assetUrl";
import { ADMIN_API_BASE_URL, listAdminAssets } from "../adminApiClient";
import type { AdminAssetItem } from "../types";
import { toErrorText } from "../utils";

function isVideoAsset(asset: AdminAssetItem) {
    const mime = (asset.mimeType || "").toLowerCase();
    if (mime.startsWith("video/")) return true;
    return /\.(mp4|mov|webm|m4v)(\?.*)?$/i.test(asset.url);
}

function shouldHideUnreachableAssetInDev(asset: AdminAssetItem) {
    if (!import.meta.env.DEV) return false;
    try {
        const parsed = new URL(asset.url);
        const host = parsed.hostname.toLowerCase();
        if (!host.endsWith(".example")) return false;
        return !parsed.pathname.includes("/uploads/");
    } catch {
        return false;
    }
}

function buildPreviewSrcCandidates(asset: AdminAssetItem) {
    const primary = resolveRenderableAssetUrl(asset.url, ADMIN_API_BASE_URL);
    const fallback = asset.url;
    if (!fallback || fallback === primary) return [primary].filter(Boolean);
    return [primary, fallback].filter(Boolean);
}

function AssetPreviewMedia({
    asset,
    controls = false,
}: {
    asset: AdminAssetItem;
    controls?: boolean;
}) {
    const candidates = buildPreviewSrcCandidates(asset);
    const [candidateIndex, setCandidateIndex] = useState(0);
    const activeSrc = candidates[candidateIndex];

    useEffect(() => {
        setCandidateIndex(0);
    }, [asset.id, asset.url]);

    const handleError = () => {
        setCandidateIndex((prev) => Math.min(prev + 1, candidates.length));
    };

    if (!activeSrc) {
        return <div className="admin-asset-thumb-fallback">미리보기 없음</div>;
    }

    if (isVideoAsset(asset)) {
        return (
            <video
                src={activeSrc}
                muted
                preload="metadata"
                controls={controls}
                onError={handleError}
            />
        );
    }

    return (
        <img
            src={activeSrc}
            alt={asset.alt || "Asset"}
            loading={controls ? undefined : "lazy"}
            onError={handleError}
        />
    );
}

export function AssetLibraryScreen() {
    const [items, setItems] = useState<AdminAssetItem[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [selected, setSelected] = useState<AdminAssetItem | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await listAdminAssets({ q: search || undefined, page, pageSize: 30 });
            setItems(response.items);
            setTotalPages(response.pageInfo?.totalPages ?? 1);
        } catch (err) {
            setError(toErrorText(err));
        } finally {
            setLoading(false);
        }
    }, [search, page]);

    useEffect(() => { void load(); }, [load]);

    const visibleItems = items.filter((asset) => !shouldHideUnreachableAssetInDev(asset));

    return (
        <section className="admin-screen">
            <div className="admin-detail-header">
                <h2>Asset Library</h2>
            </div>

            <div className="admin-filter-row">
                <input
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                    placeholder="검색..."
                    aria-label="에셋 검색"
                    style={{ maxWidth: 260 }}
                />
                <button type="button" onClick={load} disabled={loading}>
                    {loading ? "Loading..." : "Refresh"}
                </button>
            </div>

            {error ? <p className="admin-error">{error}</p> : null}

            <div className="admin-grid-two" style={{ marginTop: 16 }}>
                {/* Grid */}
                <div>
                    <div className="admin-asset-grid">
                        {visibleItems.map((asset) => (
                            <div
                                key={asset.id}
                                className={`admin-asset-card ${selected?.id === asset.id ? "is-selected" : ""}`}
                                onClick={() => setSelected(asset)}
                                tabIndex={0}
                                role="option"
                                aria-selected={selected?.id === asset.id}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                        e.preventDefault();
                                        setSelected(asset);
                                    }
                                }}
                            >
                                <AssetPreviewMedia asset={asset} />
                                <div className="admin-asset-card-info">
                                    <p>{asset.alt || "No alt"}</p>
                                </div>
                            </div>
                        ))}
                    </div>

                    {!loading && visibleItems.length === 0 ? (
                        <p className="admin-muted" style={{ textAlign: "center", marginTop: 24 }}>
                            등록된 에셋이 없습니다.
                        </p>
                    ) : null}

                    <div className="admin-pagination">
                        <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← Prev</button>
                        <span>{page} / {totalPages}</span>
                        <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next →</button>
                    </div>
                </div>

                {/* Detail Panel */}
                <div className="admin-card admin-user-detail">
                    {selected ? (
                        <div>
                            <h3>{selected.alt || "Untitled"}</h3>
                            <div style={{ width: "100%", borderRadius: 10, marginTop: 12, overflow: "hidden" }}>
                                <AssetPreviewMedia asset={selected} controls />
                            </div>
                            <ul className="admin-list" style={{ marginTop: 12 }}>
                                <li>
                                    <strong>URL</strong>
                                    <span style={{ wordBreak: "break-all" }}>{selected.url}</span>
                                </li>
                                {selected.width && selected.height ? (
                                    <li>
                                        <strong>Dimensions</strong>
                                        <span>{selected.width} × {selected.height}</span>
                                    </li>
                                ) : null}
                                {selected.sizeBytes ? (
                                    <li>
                                        <strong>Size</strong>
                                        <span>{(selected.sizeBytes / 1024).toFixed(1)} KB</span>
                                    </li>
                                ) : null}
                                {selected.mimeType ? (
                                    <li>
                                        <strong>MIME</strong>
                                        <span>{selected.mimeType}</span>
                                    </li>
                                ) : null}
                                {selected.credit ? (
                                    <li>
                                        <strong>Credit</strong>
                                        <span>{selected.credit}</span>
                                    </li>
                                ) : null}
                            </ul>
                        </div>
                    ) : (
                        <p className="admin-muted" style={{ textAlign: "center", paddingTop: 48 }}>
                            에셋을 선택하면 상세 정보가 표시됩니다.
                        </p>
                    )}
                </div>
            </div>
        </section>
    );
}
