import { useEffect, useRef, useState } from "react";

interface MobilePreviewPanelProps {
    slug: string | null;
    open: boolean;
    onClose: () => void;
}

export function MobilePreviewPanel({ slug, open, onClose }: MobilePreviewPanelProps) {
    const iframeRef = useRef<HTMLIFrameElement>(null);
    const [refreshKey, setRefreshKey] = useState(0);

    useEffect(() => {
        if (open && slug) {
            setRefreshKey((k) => k + 1);
        }
    }, [open, slug]);

    const previewUrl = slug ? `/articles/${encodeURIComponent(slug)}` : "";

    return (
        <aside
            className={`admin-mobile-preview ${open ? "is-open" : ""}`}
            aria-label="Mobile preview panel"
            aria-hidden={!open}
        >
            <div className="admin-mobile-preview-header">
                <h4>Mobile Preview</h4>
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="프리뷰 닫기"
                    style={{
                        background: "none",
                        border: "none",
                        color: "inherit",
                        cursor: "pointer",
                        fontSize: "16px",
                    }}
                >
                    ✕
                </button>
            </div>

            <div className="admin-mobile-preview-frame">
                {slug && open ? (
                    <iframe
                        ref={iframeRef}
                        key={refreshKey}
                        src={previewUrl}
                        title="Article mobile preview"
                        sandbox="allow-same-origin allow-scripts"
                    />
                ) : (
                    <p className="admin-muted" style={{ textAlign: "center" }}>
                        아티클을 선택하면 프리뷰가 표시됩니다.
                    </p>
                )}
            </div>
        </aside>
    );
}
