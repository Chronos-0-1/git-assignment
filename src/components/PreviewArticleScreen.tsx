import { useEffect, useMemo, useState } from "react";
import { getPreviewArticle, type ArticleDetailDTO } from "../lib/api";
import { useReadingSettings } from "../state/ReadingSettingsContext";
import { SmartImage } from "./SmartImage";
import { StickyScenesBlock, groupStickySceneBlocks } from "./StickyScenesBlock";

interface PreviewArticleScreenProps {
  slug: string;
  token: string;
}

function BlockView({ block }: { block: ArticleDetailDTO["blocks"][number] }) {
  if (block.type === "heading") {
    const HeadingTag = `h${Math.max(1, Math.min(6, block.level))}` as const;
    return (
      <HeadingTag className="mt-6 font-['Playfair_Display',serif] text-[24px] leading-[30px] text-white">
        {block.text}
      </HeadingTag>
    );
  }

  if (block.type === "paragraph") {
    return (
      <p className="mt-4 font-['Noto_Sans_KR:Regular',sans-serif] text-[15px] leading-[1.9] text-white/86">
        {block.text}
      </p>
    );
  }

  if (block.type === "pullQuote") {
    return (
      <blockquote className="mt-8 border-l-2 border-white/30 pl-4">
        <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',serif] italic text-[18px] leading-[1.65] text-white/92">
          {block.quote}
        </p>
        {block.attribution ? (
          <footer className="mt-3 font-['Inter:Regular',sans-serif] text-[12px] text-white/55">
            {block.attribution}
          </footer>
        ) : null}
      </blockquote>
    );
  }

  if (block.type === "note") {
    return (
      <aside className="mt-6 rounded-[10px] border border-white/15 bg-white/[0.04] px-4 py-3">
        <p className="font-['Inter:Regular','Noto_Sans_KR:Regular',sans-serif] text-[13px] leading-[1.8] text-white/78">
          {block.text}
        </p>
      </aside>
    );
  }

  if (block.type === "figure") {
    return (
      <figure className="mt-8">
        <SmartImage
          src={block.figure.url}
          alt={block.figure.alt}
          className="w-full rounded-[8px] object-cover"
          width={1280}
          height={960}
          aspectRatio="4 / 3"
          sizes="(max-width: 420px) 100vw, 420px"
        />
        {(block.figure.caption || block.figure.credit) && (
          <figcaption className="mt-2 font-['Inter:Regular',sans-serif] text-[11px] leading-[1.6] text-white/55">
            {block.figure.caption ? <span>{block.figure.caption}</span> : null}
            {block.figure.caption && block.figure.credit ? <span> · </span> : null}
            {block.figure.credit ? <span>{block.figure.credit}</span> : null}
          </figcaption>
        )}
      </figure>
    );
  }

  if (block.type === "threeEmbed") {
    return (
      <div className="mt-6 rounded-[10px] border border-white/15 bg-white/[0.03] px-4 py-3">
        <p className="font-['Inter:Regular',sans-serif] text-[12px] text-white/70">
          3D Embed: {block.title ?? block.embedId}
        </p>
      </div>
    );
  }

  if (block.type === "stickyScene") {
    return null;
  }

  return (
    <div className="mt-6 rounded-[10px] border border-white/15 bg-white/[0.03] px-4 py-3">
      <p className="font-['Inter:Regular',sans-serif] text-[12px] text-white/70">
        Unsupported block
      </p>
    </div>
  );
}

export function PreviewArticleScreen({ slug, token }: PreviewArticleScreenProps) {
  const { settings: readingSettings, resolved: readingSettingsResolved } = useReadingSettings();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [article, setArticle] = useState<ArticleDetailDTO | null>(null);

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setError(null);

    void getPreviewArticle(slug, token)
      .then((data) => {
        if (cancelled) return;
        setArticle(data);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : "Preview load failed.";
        setError(message);
      })
      .finally(() => {
        if (cancelled) return;
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, token]);

  const publishedLabel = useMemo(() => {
    if (!article) return "";
    const value = new Date(article.publishedAt);
    if (Number.isNaN(value.getTime())) return "";
    return value.toLocaleDateString("ko-KR");
  }, [article]);

  const articleRenderSegments = useMemo(
    () => (article ? groupStickySceneBlocks(article.blocks) : []),
    [article],
  );
  const hasOnlyStickyScenes = useMemo(() => {
    if (!article || article.blocks.length === 0) return false;
    return article.blocks.every((block) => block.type === "stickyScene");
  }, [article]);

  if (loading) {
    return (
      <div className="px-6 py-10 text-white/70">
        <p className="font-['Inter:Regular',sans-serif] text-[13px]">Preview loading...</p>
      </div>
    );
  }

  if (error || !article) {
    return (
      <div className="px-6 py-10">
        <p className="font-['Playfair_Display',serif] text-[28px] leading-[34px] text-white">
          프리뷰 링크를 확인할 수 없습니다.
        </p>
        <p className="mt-4 font-['Inter:Regular','Noto_Sans_KR:Regular',sans-serif] text-[13px] leading-[1.8] text-white/60">
          링크가 만료되었거나 접근 권한이 없습니다.
        </p>
      </div>
    );
  }

  if (hasOnlyStickyScenes) {
    return (
      <article className="pb-28">
        <section className="reading-body">
          {articleRenderSegments.map((segment, index) => {
            if (segment.kind === "stickyScenes") {
              return (
                <StickyScenesBlock
                  key={`preview-sticky-scenes:${index}`}
                  scenes={segment.scenes}
                  reducedMotion={readingSettingsResolved.reduceMotion}
                  panSpeedMultiplier={readingSettings.scenePanSpeed}
                />
              );
            }
            return <BlockView key={`${segment.block.type}:${index}`} block={segment.block} />;
          })}
        </section>
      </article>
    );
  }

  return (
    <article className="px-6 pb-28 pt-8">
      <p className="font-['Inter:Regular',sans-serif] text-[11px] uppercase tracking-[0.16em] text-white/45">
        Preview
      </p>
      <h1 className="mt-3 font-['Playfair_Display',serif] text-[34px] leading-[38px] text-white">
        {article.title}
      </h1>
      <p className="mt-3 font-['Inter:Regular','Noto_Sans_KR:Regular',sans-serif] text-[14px] leading-[1.8] text-white/72">
        {article.summary}
      </p>
      <p className="mt-4 font-['Inter:Regular',sans-serif] text-[11px] text-white/45">
        {article.author.name}
        {publishedLabel ? ` · ${publishedLabel}` : ""}
      </p>

      {article.cover ? (
        <figure className="mt-8">
          <SmartImage
            src={article.cover.url}
            alt={article.cover.alt}
            className="w-full rounded-[10px] object-cover"
            width={1280}
            height={800}
            aspectRatio="16 / 10"
            sizes="(max-width: 420px) 100vw, 420px"
          />
        </figure>
      ) : null}

      <section className="reading-body mt-8">
        {articleRenderSegments.map((segment, index) => {
          if (segment.kind === "stickyScenes") {
            return (
              <StickyScenesBlock
                key={`preview-sticky-scenes:${index}`}
                scenes={segment.scenes}
                reducedMotion={readingSettingsResolved.reduceMotion}
                panSpeedMultiplier={readingSettings.scenePanSpeed}
              />
            );
          }
          return <BlockView key={`${segment.block.type}:${index}`} block={segment.block} />;
        })}
      </section>
    </article>
  );
}
