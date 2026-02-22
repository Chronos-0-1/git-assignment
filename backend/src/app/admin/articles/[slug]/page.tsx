"use client";

import { useParams } from "next/navigation";
import RequireAdmin from "../../_components/RequireAdmin";
import ArticleEditor from "../../_components/ArticleEditor";

export default function AdminArticleDetailPage() {
  const params = useParams<{ slug: string }>();
  const slugParam = Array.isArray(params.slug) ? params.slug[0] : params.slug;

  return (
    <RequireAdmin>
      <ArticleEditor articleKey={slugParam} />
    </RequireAdmin>
  );
}

