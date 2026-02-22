"use client";

import RequireAdmin from "../../_components/RequireAdmin";
import ArticleEditor from "../../_components/ArticleEditor";

export default function AdminNewArticlePage() {
  return (
    <RequireAdmin>
      <ArticleEditor />
    </RequireAdmin>
  );
}

