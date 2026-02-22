import { useCallback, useEffect, useMemo, useState } from "react";
import {
  adminGetOpsConfig,
  adminGetOpsSummary,
  adminListAccountDeletionRequests,
  adminListCronRuns,
  adminListPushCampaigns,
  adminListMagazines,
  adminGetMagazineCuration,
  adminExchangeSession,
  adminEnqueueRevenueCatSync,
  adminGetAnalyticsOverview,
  adminGetAnalyticsSummary,
  adminListAnalyticsEvents,
  adminListExperiments,
  adminCreateExperiment,
  adminUpdateExperiment,
  adminGetSubscriptionOverview,
  adminGetSubscriptionWebhookDetail,
  adminGetUserDetail,
  adminGrantEntitlement,
  adminListSubscriptionJobs,
  adminListSubscriptionWebhooks,
  adminMergeUsers,
  adminRequeueSubscriptionJob,
  adminRevokeEntitlement,
  adminSearchUsers,
  adminSyncRevenueCatNow,
  adminUpdateMagazineCuration,
  adminUpdateOpsConfig,
  adminLogoutSession,
  type AdminAccountDeletionRequestDTO,
  type AdminSubscriptionJobDTO,
  type AdminSubscriptionOverviewDTO,
  type AdminSubscriptionWebhookDTO,
  type AdminSubscriptionWebhookDetailDTO,
  type AdminAnalyticsOverviewDTO,
  type AdminAnalyticsSummaryDTO,
  type AdminAnalyticsEventListItemDTO,
  type AdminExperimentDTO,
  type ExperimentEnv,
  type ExperimentStatus,
  type ExperimentVariantDTO,
  type AdminCronRunDTO,
  type AdminOpsConfigSwitchesDTO,
  type AdminOpsSummaryDTO,
  type AdminPushCampaignDTO,
  type AdminMagazineListItemDTO,
  type AdminMagazineCurationDTO,
  type AdminMagazineCurationSectionDTO,
  type AdminUserDetailDTO,
  type AdminUserSearchItemDTO,
} from "../lib/api";
import { SupportTicketsTab } from "./admin/SupportTicketsTab";

const ADMIN_SESSION_STORAGE_KEY = "arte.adminSessionToken";

type AdminTab =
  | "users"
  | "subscriptions"
  | "analytics"
  | "experiments"
  | "curation"
  | "support"
  | "ops";

function readStoredAdminApiKey() {
  if (typeof window === "undefined") return "";
  try {
    return window.sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY)?.trim() ?? "";
  } catch {
    return "";
  }
}

function saveStoredAdminApiKey(value: string) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, value);
  } catch {
    // noop
  }
}

function clearStoredAdminApiKey() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
  } catch {
    // noop
  }
}

function messageFromError(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "요청 처리 중 오류가 발생했습니다.";
}

function toAppUserId(userId: string | null | undefined) {
  if (!userId) return "";
  return `u_${userId}`;
}

function formatDate(value: string | null | undefined) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

function formatVariantsJson(variants: ExperimentVariantDTO[]) {
  return JSON.stringify(variants, null, 2);
}

function parseVariantsJson(raw: string): ExperimentVariantDTO[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("variants JSON 형식이 올바르지 않습니다.");
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error("variants는 1개 이상의 배열이어야 합니다.");
  }

  const variants = parsed as Array<Record<string, unknown>>;
  return variants.map((variant, index) => {
    const id = typeof variant.id === "string" ? variant.id.trim() : "";
    const weight = typeof variant.weight === "number" ? variant.weight : NaN;
    const config =
      variant.config && typeof variant.config === "object" && !Array.isArray(variant.config)
        ? (variant.config as Record<string, unknown>)
        : {};

    if (!id || id.length > 20) {
      throw new Error(`variants[${index}].id 값이 유효하지 않습니다.`);
    }
    if (!Number.isFinite(weight) || weight < 0 || weight > 100) {
      throw new Error(`variants[${index}].weight 값이 유효하지 않습니다.`);
    }

    return {
      id,
      weight: Math.trunc(weight),
      config,
    };
  });
}

const DEFAULT_PAYWALL_V1_VARIANTS_JSON = formatVariantsJson([
  {
    id: "A",
    weight: 50,
    config: {
      headline: "한 편의 에세이를 더 깊게",
      subhead: "매주 큐레이션 · 전체 아카이브 · 오프라인 저장",
      cta: "구독 시작하기",
      defaultPlan: "yearly",
      layout: "minimal",
      triggerType: "onPremiumOpen",
    },
  },
  {
    id: "B",
    weight: 50,
    config: {
      headline: "ARTE 전체 아카이브를 여세요",
      subhead: "광고 없이 · 오프라인 · 프리미엄 섹션",
      cta: "프리미엄 열기",
      defaultPlan: "monthly",
      layout: "editorial",
      triggerType: "onPremiumOpen",
    },
  },
]);

function StatusBadge({ value }: { value: string }) {
  const normalized = value.toLowerCase();
  const className =
    normalized === "error"
      ? "border-red-300/40 text-red-200"
      : normalized === "processing"
        ? "border-amber-300/40 text-amber-200"
        : normalized === "pending"
          ? "border-blue-300/40 text-blue-200"
          : "border-emerald-300/40 text-emerald-200";

  return (
    <span className={`inline-flex rounded-sm border px-2 py-0.5 text-[11px] ${className}`}>
      {value}
    </span>
  );
}

export function AdminPage() {
  const [adminApiKeyInput, setAdminApiKeyInput] = useState("");
  const [adminApiKey, setAdminApiKey] = useState("");
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>("users");

  // Users tab states
  const [q, setQ] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [users, setUsers] = useState<AdminUserSearchItemDTO[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminUserDetailDTO | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [entitlementId, setEntitlementId] = useState("pro");
  const [entitlementExpiresAt, setEntitlementExpiresAt] = useState("");
  const [sourceUserId, setSourceUserId] = useState("");
  const [targetUserId, setTargetUserId] = useState("");

  // Subscriptions tab states
  const [subOverview, setSubOverview] = useState<AdminSubscriptionOverviewDTO | null>(null);
  const [subOverviewLoading, setSubOverviewLoading] = useState(false);
  const [subOverviewError, setSubOverviewError] = useState<string | null>(null);

  const [subUserQuery, setSubUserQuery] = useState("");
  const [subUserResults, setSubUserResults] = useState<AdminUserSearchItemDTO[]>([]);
  const [subUserSearching, setSubUserSearching] = useState(false);
  const [subUserSearchError, setSubUserSearchError] = useState<string | null>(null);
  const [subSelectedUserId, setSubSelectedUserId] = useState<string | null>(null);
  const [subSelectedUserDetail, setSubSelectedUserDetail] = useState<AdminUserDetailDTO | null>(null);
  const [subSelectedUserLoading, setSubSelectedUserLoading] = useState(false);
  const [subSelectedUserError, setSubSelectedUserError] = useState<string | null>(null);

  const [userJobs, setUserJobs] = useState<AdminSubscriptionJobDTO[]>([]);
  const [userWebhooks, setUserWebhooks] = useState<AdminSubscriptionWebhookDTO[]>([]);
  const [userContextLoading, setUserContextLoading] = useState(false);

  const [jobs, setJobs] = useState<AdminSubscriptionJobDTO[]>([]);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [jobsError, setJobsError] = useState<string | null>(null);
  const [jobsStatusFilter, setJobsStatusFilter] = useState<"" | "pending" | "processing" | "done" | "error">("");
  const [jobsQuery, setJobsQuery] = useState("");

  const [webhooks, setWebhooks] = useState<AdminSubscriptionWebhookDTO[]>([]);
  const [webhooksLoading, setWebhooksLoading] = useState(false);
  const [webhooksError, setWebhooksError] = useState<string | null>(null);
  const [webhooksQuery, setWebhooksQuery] = useState("");

  const [selectedWebhookId, setSelectedWebhookId] = useState<string | null>(null);
  const [webhookDetail, setWebhookDetail] = useState<AdminSubscriptionWebhookDetailDTO | null>(null);
  const [webhookDetailLoading, setWebhookDetailLoading] = useState(false);
  const [webhookDetailError, setWebhookDetailError] = useState<string | null>(null);
  const [includePayload, setIncludePayload] = useState(false);
  const [analyticsOverview, setAnalyticsOverview] = useState<AdminAnalyticsOverviewDTO | null>(null);
  const [analyticsSummary, setAnalyticsSummary] = useState<AdminAnalyticsSummaryDTO | null>(null);
  const [analyticsEvents, setAnalyticsEvents] = useState<AdminAnalyticsEventListItemDTO[]>([]);
  const [analyticsEventNameFilter, setAnalyticsEventNameFilter] = useState("");
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);

  // Experiments tab states
  const [experiments, setExperiments] = useState<AdminExperimentDTO[]>([]);
  const [experimentsLoading, setExperimentsLoading] = useState(false);
  const [experimentsError, setExperimentsError] = useState<string | null>(null);
  const [experimentEnvFilter, setExperimentEnvFilter] = useState<"" | ExperimentEnv>("");
  const [experimentStatusFilter, setExperimentStatusFilter] = useState<"" | ExperimentStatus>("");
  const [experimentEditingId, setExperimentEditingId] = useState<string | null>(null);
  const [experimentEnv, setExperimentEnv] = useState<ExperimentEnv>("staging");
  const [experimentKey, setExperimentKey] = useState("paywall_v1");
  const [experimentStatus, setExperimentStatus] = useState<ExperimentStatus>("draft");
  const [experimentDescription, setExperimentDescription] = useState("");
  const [experimentVariantsJson, setExperimentVariantsJson] = useState(
    DEFAULT_PAYWALL_V1_VARIANTS_JSON,
  );
  const [experimentSaving, setExperimentSaving] = useState(false);

  // Curation tab states
  const [magazines, setMagazines] = useState<AdminMagazineListItemDTO[]>([]);
  const [magazinesLoading, setMagazinesLoading] = useState(false);
  const [magazinesError, setMagazinesError] = useState<string | null>(null);
  const [selectedMagazineSlug, setSelectedMagazineSlug] = useState<string>("");
  const [curationData, setCurationData] = useState<AdminMagazineCurationDTO | null>(null);
  const [curationSectionsDraft, setCurationSectionsDraft] = useState<AdminMagazineCurationSectionDTO[]>([]);
  const [curationLoading, setCurationLoading] = useState(false);
  const [curationSaving, setCurationSaving] = useState(false);
  const [curationError, setCurationError] = useState<string | null>(null);

  // Ops tab states
  const [opsSwitches, setOpsSwitches] = useState<AdminOpsConfigSwitchesDTO | null>(null);
  const [opsLoading, setOpsLoading] = useState(false);
  const [opsError, setOpsError] = useState<string | null>(null);
  const [opsSummary, setOpsSummary] = useState<AdminOpsSummaryDTO | null>(null);
  const [opsDeletionRequests, setOpsDeletionRequests] = useState<AdminAccountDeletionRequestDTO[]>([]);
  const [opsPushCampaigns, setOpsPushCampaigns] = useState<AdminPushCampaignDTO[]>([]);
  const [opsCronRuns, setOpsCronRuns] = useState<AdminCronRunDTO[]>([]);

  useEffect(() => {
    setAdminApiKey(readStoredAdminApiKey());
  }, []);

  const isAuthorized = adminApiKey.trim().length > 0;
  const selectedUserEmail = detail?.user.email ?? "";

  const summaryText = useMemo(() => {
    if (!detail) return null;
    return `status=${detail.user.status}${detail.user.mergedIntoUserId ? ` -> ${detail.user.mergedIntoUserId}` : ""}`;
  }, [detail]);

  const subSelectedAppUserId = useMemo(
    () => toAppUserId(subSelectedUserDetail?.user.id ?? subSelectedUserId),
    [subSelectedUserDetail?.user.id, subSelectedUserId],
  );

  const subProEntitlement = useMemo(
    () =>
      subSelectedUserDetail?.entitlements.find(
        (entitlement) => entitlement.entitlementId === "pro",
      ) ?? null,
    [subSelectedUserDetail],
  );

  const saveAdminKey = useCallback(async () => {
    const normalized = adminApiKeyInput.trim();
    if (!normalized) {
      setActionMessage("Admin API Key를 입력하세요.");
      return;
    }

    setActionMessage(null);
    try {
      const exchanged = await adminExchangeSession({
        adminApiKey: normalized,
      });
      setAdminApiKey(exchanged.token);
      saveStoredAdminApiKey(exchanged.token);
      setAdminApiKeyInput("");
      setActionMessage("Admin session token 발급 완료.");
    } catch (error) {
      setActionMessage(messageFromError(error));
    }
  }, [adminApiKeyInput]);

  const clearAdminKey = useCallback(async () => {
    const token = adminApiKey.trim();
    if (token) {
      try {
        await adminLogoutSession({ adminSessionToken: token });
      } catch {
        // ignore logout errors and clear local session anyway
      }
    }

    clearStoredAdminApiKey();
    setAdminApiKey("");
    setAdminApiKeyInput("");
    setUsers([]);
    setSubUserResults([]);
    setDetail(null);
    setSubSelectedUserDetail(null);
    setSelectedUserId(null);
    setSubSelectedUserId(null);
    setSubOverview(null);
    setAnalyticsOverview(null);
    setAnalyticsSummary(null);
    setAnalyticsEvents([]);
    setAnalyticsEventNameFilter("");
    setExperiments([]);
    setExperimentEditingId(null);
    setMagazines([]);
    setSelectedMagazineSlug("");
    setCurationData(null);
    setCurationSectionsDraft([]);
    setJobs([]);
    setWebhooks([]);
    setWebhookDetail(null);
    setOpsSwitches(null);
    setOpsSummary(null);
    setOpsDeletionRequests([]);
    setOpsPushCampaigns([]);
    setOpsCronRuns([]);
    setActionMessage("Admin session token을 제거했습니다.");
  }, [adminApiKey]);

  const runSearch = useCallback(async () => {
    if (!isAuthorized || !q.trim()) return;
    setSearching(true);
    setSearchError(null);
    setActionMessage(null);
    try {
      const response = await adminSearchUsers({
        adminApiKey: adminApiKey.trim(),
        q: q.trim(),
        page: 1,
        pageSize: 20,
      });
      setUsers(response.items);
      if (response.items.length > 0) {
        setSelectedUserId((current) => current ?? response.items[0].id);
      }
    } catch (error) {
      setSearchError(messageFromError(error));
      setUsers([]);
      setSelectedUserId(null);
      setDetail(null);
    } finally {
      setSearching(false);
    }
  }, [adminApiKey, isAuthorized, q]);

  const loadUserDetail = useCallback(
    async (userId: string) => {
      if (!isAuthorized) return;
      setDetailLoading(true);
      setDetailError(null);
      try {
        const response = await adminGetUserDetail({
          adminApiKey: adminApiKey.trim(),
          userId,
        });
        setDetail(response);
      } catch (error) {
        setDetail(null);
        setDetailError(messageFromError(error));
      } finally {
        setDetailLoading(false);
      }
    },
    [adminApiKey, isAuthorized],
  );

  useEffect(() => {
    if (!selectedUserId || !isAuthorized) return;
    void loadUserDetail(selectedUserId);
  }, [isAuthorized, loadUserDetail, selectedUserId]);

  const runGrant = useCallback(async () => {
    if (!isAuthorized || !selectedUserEmail || !entitlementId.trim()) return;
    setActionMessage(null);
    try {
      await adminGrantEntitlement({
        adminApiKey: adminApiKey.trim(),
        email: selectedUserEmail,
        entitlementId: entitlementId.trim(),
        expiresAt: entitlementExpiresAt.trim() || undefined,
      });
      setActionMessage("Entitlement grant 완료.");
      if (selectedUserId) {
        await loadUserDetail(selectedUserId);
      }
    } catch (error) {
      setActionMessage(messageFromError(error));
    }
  }, [
    adminApiKey,
    entitlementExpiresAt,
    entitlementId,
    isAuthorized,
    loadUserDetail,
    selectedUserEmail,
    selectedUserId,
  ]);

  const runRevoke = useCallback(async () => {
    if (!isAuthorized || !selectedUserEmail || !entitlementId.trim()) return;
    setActionMessage(null);
    try {
      await adminRevokeEntitlement({
        adminApiKey: adminApiKey.trim(),
        email: selectedUserEmail,
        entitlementId: entitlementId.trim(),
      });
      setActionMessage("Entitlement revoke 완료.");
      if (selectedUserId) {
        await loadUserDetail(selectedUserId);
      }
    } catch (error) {
      setActionMessage(messageFromError(error));
    }
  }, [
    adminApiKey,
    entitlementId,
    isAuthorized,
    loadUserDetail,
    selectedUserEmail,
    selectedUserId,
  ]);

  const runMerge = useCallback(
    async (dryRun: boolean) => {
      if (!isAuthorized || !sourceUserId.trim() || !targetUserId.trim()) return;
      setActionMessage(null);
      try {
        const result = await adminMergeUsers({
          adminApiKey: adminApiKey.trim(),
          sourceUserId: sourceUserId.trim(),
          targetUserId: targetUserId.trim(),
          dryRun,
        });
        setActionMessage(
          dryRun
            ? `dryRun: oauth=${result.summary.oauthAccountsToMove}, entitlement=${result.summary.entitlementsToMerge}, sessions=${result.summary.sessionsToRevoke}`
            : "merge 실행 완료.",
        );
        if (!dryRun) {
          if (selectedUserId) {
            await loadUserDetail(selectedUserId);
          }
          void runSearch();
        }
      } catch (error) {
        setActionMessage(messageFromError(error));
      }
    },
    [
      adminApiKey,
      isAuthorized,
      loadUserDetail,
      runSearch,
      selectedUserId,
      sourceUserId,
      targetUserId,
    ],
  );

  const loadSubscriptionOverview = useCallback(async () => {
    if (!isAuthorized) return;
    setSubOverviewLoading(true);
    setSubOverviewError(null);

    try {
      const overview = await adminGetSubscriptionOverview({
        adminApiKey: adminApiKey.trim(),
      });
      setSubOverview(overview);
    } catch (error) {
      setSubOverviewError(messageFromError(error));
      setSubOverview(null);
    } finally {
      setSubOverviewLoading(false);
    }
  }, [adminApiKey, isAuthorized]);

  const loadAnalyticsOverview = useCallback(async () => {
    if (!isAuthorized) return;
    setAnalyticsLoading(true);
    setAnalyticsError(null);

    try {
      const [overview, summary, eventsResponse] = await Promise.all([
        adminGetAnalyticsOverview({
          adminApiKey: adminApiKey.trim(),
        }),
        adminGetAnalyticsSummary({
          adminApiKey: adminApiKey.trim(),
        }),
        adminListAnalyticsEvents({
          adminApiKey: adminApiKey.trim(),
          name: analyticsEventNameFilter.trim() || undefined,
          page: 1,
          pageSize: 20,
        }),
      ]);
      setAnalyticsOverview(overview);
      setAnalyticsSummary(summary);
      setAnalyticsEvents(eventsResponse.items);
    } catch (error) {
      setAnalyticsError(messageFromError(error));
      setAnalyticsOverview(null);
      setAnalyticsSummary(null);
      setAnalyticsEvents([]);
    } finally {
      setAnalyticsLoading(false);
    }
  }, [adminApiKey, analyticsEventNameFilter, isAuthorized]);

  const resetExperimentEditor = useCallback(() => {
    setExperimentEditingId(null);
    setExperimentEnv("staging");
    setExperimentKey("paywall_v1");
    setExperimentStatus("draft");
    setExperimentDescription("");
    setExperimentVariantsJson(DEFAULT_PAYWALL_V1_VARIANTS_JSON);
  }, []);

  const selectExperimentForEdit = useCallback((experiment: AdminExperimentDTO) => {
    setExperimentEditingId(experiment.id);
    setExperimentEnv(experiment.env);
    setExperimentKey(experiment.key);
    setExperimentStatus(experiment.status);
    setExperimentDescription(experiment.description ?? "");
    setExperimentVariantsJson(formatVariantsJson(experiment.variants));
  }, []);

  const loadExperimentsList = useCallback(async () => {
    if (!isAuthorized) return;
    setExperimentsLoading(true);
    setExperimentsError(null);

    try {
      const response = await adminListExperiments({
        adminApiKey: adminApiKey.trim(),
        env: experimentEnvFilter || undefined,
        status: experimentStatusFilter || undefined,
        page: 1,
        pageSize: 100,
      });
      setExperiments(response.items);
    } catch (error) {
      setExperiments([]);
      setExperimentsError(messageFromError(error));
    } finally {
      setExperimentsLoading(false);
    }
  }, [adminApiKey, experimentEnvFilter, experimentStatusFilter, isAuthorized]);

  const saveExperiment = useCallback(async () => {
    if (!isAuthorized) return;

    const normalizedKey = experimentKey.trim().toLowerCase();
    if (!normalizedKey) {
      setActionMessage("Experiment key를 입력하세요.");
      return;
    }

    let variants: ExperimentVariantDTO[];
    try {
      variants = parseVariantsJson(experimentVariantsJson);
    } catch (error) {
      setActionMessage(messageFromError(error));
      return;
    }

    setExperimentSaving(true);
    setActionMessage(null);
    try {
      if (experimentEditingId) {
        await adminUpdateExperiment({
          adminApiKey: adminApiKey.trim(),
          id: experimentEditingId,
          payload: {
            status: experimentStatus,
            description: experimentDescription.trim() || null,
            variants,
          },
        });
        setActionMessage("Experiment 수정 완료.");
      } else {
        await adminCreateExperiment({
          adminApiKey: adminApiKey.trim(),
          payload: {
            env: experimentEnv,
            key: normalizedKey,
            status: experimentStatus,
            description: experimentDescription.trim() || undefined,
            variants,
          },
        });
        setActionMessage("Experiment 생성 완료.");
      }

      await loadExperimentsList();
    } catch (error) {
      setActionMessage(messageFromError(error));
    } finally {
      setExperimentSaving(false);
    }
  }, [
    adminApiKey,
    experimentDescription,
    experimentEditingId,
    experimentEnv,
    experimentKey,
    experimentStatus,
    experimentVariantsJson,
    isAuthorized,
    loadExperimentsList,
  ]);

  const loadMagazineList = useCallback(async () => {
    if (!isAuthorized) return;
    setMagazinesLoading(true);
    setMagazinesError(null);

    try {
      const response = await adminListMagazines({
        adminApiKey: adminApiKey.trim(),
        page: 1,
        pageSize: 50,
      });
      setMagazines(response.items);

      const firstSlug = response.items[0]?.slug ?? "";
      if (!selectedMagazineSlug && firstSlug) {
        setSelectedMagazineSlug(firstSlug);
      }
    } catch (error) {
      setMagazines([]);
      setMagazinesError(messageFromError(error));
    } finally {
      setMagazinesLoading(false);
    }
  }, [adminApiKey, isAuthorized, selectedMagazineSlug]);

  const loadMagazineCuration = useCallback(
    async (slugOrId: string) => {
      if (!isAuthorized || !slugOrId.trim()) {
        setCurationData(null);
        setCurationSectionsDraft([]);
        return;
      }

      setCurationLoading(true);
      setCurationError(null);

      try {
        const curation = await adminGetMagazineCuration({
          adminApiKey: adminApiKey.trim(),
          slugOrId: slugOrId.trim(),
        });
        setCurationData(curation);
        setCurationSectionsDraft(
          curation.sections.map((section) => ({
            key: section.key,
            title: section.title,
            description: section.description,
            articleSlugs: section.articleSlugs ?? [],
            layout: section.layout ?? "list",
          })),
        );
      } catch (error) {
        setCurationData(null);
        setCurationSectionsDraft([]);
        setCurationError(messageFromError(error));
      } finally {
        setCurationLoading(false);
      }
    },
    [adminApiKey, isAuthorized],
  );

  const saveMagazineCuration = useCallback(async () => {
    if (!isAuthorized || !selectedMagazineSlug.trim()) {
      return;
    }

    setCurationSaving(true);
    setActionMessage(null);
    setCurationError(null);

    try {
      await adminUpdateMagazineCuration({
        adminApiKey: adminApiKey.trim(),
        slugOrId: selectedMagazineSlug.trim(),
        sections: curationSectionsDraft.map((section) => ({
          key: section.key.trim(),
          title: section.title.trim(),
          description: section.description?.trim() || undefined,
          articleSlugs: (section.articleSlugs ?? [])
            .map((slug) => slug.trim().toLowerCase())
            .filter((slug) => slug.length > 0),
          layout: section.layout ?? "list",
        })),
      });
      setActionMessage("큐레이션 저장 완료.");
      await loadMagazineCuration(selectedMagazineSlug.trim());
    } catch (error) {
      setCurationError(messageFromError(error));
    } finally {
      setCurationSaving(false);
    }
  }, [
    adminApiKey,
    curationSectionsDraft,
    isAuthorized,
    loadMagazineCuration,
    selectedMagazineSlug,
  ]);

  const loadOpsData = useCallback(async () => {
    if (!isAuthorized) return;
    setOpsLoading(true);
    setOpsError(null);

    try {
      const [switches, summary, deletionRequests, pushCampaigns, cronRuns] = await Promise.all([
        adminGetOpsConfig({
          adminApiKey: adminApiKey.trim(),
        }),
        adminGetOpsSummary({
          adminApiKey: adminApiKey.trim(),
        }),
        adminListAccountDeletionRequests({
          adminApiKey: adminApiKey.trim(),
          limit: 5,
        }),
        adminListPushCampaigns({
          adminApiKey: adminApiKey.trim(),
          page: 1,
          pageSize: 5,
        }),
        adminListCronRuns({
          adminApiKey: adminApiKey.trim(),
          page: 1,
          pageSize: 5,
        }),
      ]);

      setOpsSwitches(switches);
      setOpsSummary(summary);
      setOpsDeletionRequests(deletionRequests);
      setOpsPushCampaigns(pushCampaigns.items);
      setOpsCronRuns(cronRuns.items);
    } catch (error) {
      setOpsError(messageFromError(error));
      setOpsSwitches(null);
      setOpsSummary(null);
      setOpsDeletionRequests([]);
      setOpsPushCampaigns([]);
      setOpsCronRuns([]);
    } finally {
      setOpsLoading(false);
    }
  }, [adminApiKey, isAuthorized]);

  const saveOpsSwitches = useCallback(async () => {
    if (!isAuthorized || !opsSwitches) return;
    setActionMessage(null);

    try {
      const updated = await adminUpdateOpsConfig({
        adminApiKey: adminApiKey.trim(),
        payload: {
          KILL_PUSH_SEND: opsSwitches.pushSend,
          KILL_PURCHASE: opsSwitches.purchase,
          KILL_SIGNUP: opsSwitches.signup,
          KILL_ANALYTICS: opsSwitches.analytics,
          MAINTENANCE_MODE: opsSwitches.maintenanceMode,
          MAINTENANCE_MESSAGE: opsSwitches.maintenanceMessage,
        },
      });
      setOpsSwitches(updated.switches);
      setActionMessage("Ops config 저장 완료.");
      await loadOpsData();
    } catch (error) {
      setActionMessage(messageFromError(error));
    }
  }, [adminApiKey, isAuthorized, loadOpsData, opsSwitches]);

  const loadSubscriptionJobs = useCallback(async () => {
    if (!isAuthorized) return;
    setJobsLoading(true);
    setJobsError(null);

    try {
      const response = await adminListSubscriptionJobs({
        adminApiKey: adminApiKey.trim(),
        status: jobsStatusFilter || undefined,
        q: jobsQuery.trim() || undefined,
        page: 1,
        pageSize: 30,
      });
      setJobs(response.items);
    } catch (error) {
      setJobsError(messageFromError(error));
      setJobs([]);
    } finally {
      setJobsLoading(false);
    }
  }, [adminApiKey, isAuthorized, jobsQuery, jobsStatusFilter]);

  const loadSubscriptionWebhooks = useCallback(async () => {
    if (!isAuthorized) return;
    setWebhooksLoading(true);
    setWebhooksError(null);

    try {
      const response = await adminListSubscriptionWebhooks({
        adminApiKey: adminApiKey.trim(),
        q: webhooksQuery.trim() || undefined,
        page: 1,
        pageSize: 30,
      });
      setWebhooks(response.items);
    } catch (error) {
      setWebhooksError(messageFromError(error));
      setWebhooks([]);
    } finally {
      setWebhooksLoading(false);
    }
  }, [adminApiKey, isAuthorized, webhooksQuery]);

  const loadSubUserDetail = useCallback(
    async (userId: string) => {
      if (!isAuthorized) return;
      setSubSelectedUserLoading(true);
      setSubSelectedUserError(null);

      try {
        const response = await adminGetUserDetail({
          adminApiKey: adminApiKey.trim(),
          userId,
        });
        setSubSelectedUserDetail(response);
      } catch (error) {
        setSubSelectedUserError(messageFromError(error));
        setSubSelectedUserDetail(null);
      } finally {
        setSubSelectedUserLoading(false);
      }
    },
    [adminApiKey, isAuthorized],
  );

  const loadSubUserContext = useCallback(
    async (appUserId: string) => {
      if (!isAuthorized || !appUserId) {
        setUserJobs([]);
        setUserWebhooks([]);
        return;
      }

      setUserContextLoading(true);
      try {
        const [jobsResponse, webhooksResponse] = await Promise.all([
          adminListSubscriptionJobs({
            adminApiKey: adminApiKey.trim(),
            q: appUserId,
            page: 1,
            pageSize: 10,
          }),
          adminListSubscriptionWebhooks({
            adminApiKey: adminApiKey.trim(),
            q: appUserId,
            page: 1,
            pageSize: 10,
          }),
        ]);
        setUserJobs(jobsResponse.items);
        setUserWebhooks(webhooksResponse.items);
      } catch {
        setUserJobs([]);
        setUserWebhooks([]);
      } finally {
        setUserContextLoading(false);
      }
    },
    [adminApiKey, isAuthorized],
  );

  const runSubUserSearch = useCallback(async () => {
    if (!isAuthorized || !subUserQuery.trim()) return;

    setSubUserSearching(true);
    setSubUserSearchError(null);

    try {
      const response = await adminSearchUsers({
        adminApiKey: adminApiKey.trim(),
        q: subUserQuery.trim(),
        page: 1,
        pageSize: 20,
      });
      setSubUserResults(response.items);
      if (response.items.length > 0) {
        setSubSelectedUserId((current) => current ?? response.items[0].id);
      }
    } catch (error) {
      setSubUserSearchError(messageFromError(error));
      setSubUserResults([]);
      setSubSelectedUserId(null);
      setSubSelectedUserDetail(null);
    } finally {
      setSubUserSearching(false);
    }
  }, [adminApiKey, isAuthorized, subUserQuery]);

  useEffect(() => {
    if (!isAuthorized || activeTab !== "subscriptions") {
      return;
    }

    void loadSubscriptionOverview();
    void loadSubscriptionJobs();
    void loadSubscriptionWebhooks();
  }, [
    activeTab,
    isAuthorized,
    loadSubscriptionJobs,
    loadSubscriptionOverview,
    loadSubscriptionWebhooks,
  ]);

  useEffect(() => {
    if (!isAuthorized || activeTab !== "analytics") {
      return;
    }

    void loadAnalyticsOverview();
  }, [activeTab, isAuthorized, loadAnalyticsOverview]);

  useEffect(() => {
    if (!isAuthorized || activeTab !== "experiments") {
      return;
    }

    void loadExperimentsList();
  }, [activeTab, experimentEnvFilter, experimentStatusFilter, isAuthorized, loadExperimentsList]);

  useEffect(() => {
    if (!isAuthorized || activeTab !== "curation") {
      return;
    }

    void loadMagazineList();
  }, [activeTab, isAuthorized, loadMagazineList]);

  useEffect(() => {
    if (!isAuthorized || activeTab !== "curation" || !selectedMagazineSlug.trim()) {
      return;
    }

    void loadMagazineCuration(selectedMagazineSlug);
  }, [activeTab, isAuthorized, loadMagazineCuration, selectedMagazineSlug]);

  useEffect(() => {
    if (!isAuthorized || activeTab !== "ops") {
      return;
    }

    void loadOpsData();
  }, [activeTab, isAuthorized, loadOpsData]);

  useEffect(() => {
    if (!subSelectedUserId || !isAuthorized || activeTab !== "subscriptions") {
      return;
    }

    void loadSubUserDetail(subSelectedUserId);
  }, [activeTab, isAuthorized, loadSubUserDetail, subSelectedUserId]);

  useEffect(() => {
    if (activeTab !== "subscriptions") {
      return;
    }

    void loadSubUserContext(subSelectedAppUserId);
  }, [activeTab, loadSubUserContext, subSelectedAppUserId]);

  const runEnqueueSync = useCallback(async () => {
    if (!isAuthorized || !subSelectedUserDetail?.user.id) return;

    setActionMessage(null);
    try {
      await adminEnqueueRevenueCatSync({
        adminApiKey: adminApiKey.trim(),
        userId: subSelectedUserDetail.user.id,
      });
      setActionMessage("Sync job enqueue 완료.");
      await Promise.all([
        loadSubscriptionOverview(),
        loadSubscriptionJobs(),
        loadSubUserContext(subSelectedAppUserId),
      ]);
    } catch (error) {
      setActionMessage(messageFromError(error));
    }
  }, [
    adminApiKey,
    isAuthorized,
    loadSubUserContext,
    loadSubscriptionJobs,
    loadSubscriptionOverview,
    subSelectedAppUserId,
    subSelectedUserDetail?.user.id,
  ]);

  const runSyncNow = useCallback(async () => {
    if (!isAuthorized || !subSelectedUserDetail?.user.id) return;

    setActionMessage(null);
    try {
      const result = await adminSyncRevenueCatNow({
        adminApiKey: adminApiKey.trim(),
        userId: subSelectedUserDetail.user.id,
      });
      setActionMessage(
        `Sync now 완료: isPro=${result.isPro ? "true" : "false"}${
          result.expiresAt ? `, expiresAt=${result.expiresAt}` : ""
        }`,
      );

      await Promise.all([
        loadSubscriptionOverview(),
        loadSubscriptionJobs(),
        loadSubUserContext(subSelectedAppUserId),
        loadSubUserDetail(subSelectedUserDetail.user.id),
      ]);
    } catch (error) {
      setActionMessage(messageFromError(error));
    }
  }, [
    adminApiKey,
    isAuthorized,
    loadSubUserContext,
    loadSubUserDetail,
    loadSubscriptionJobs,
    loadSubscriptionOverview,
    subSelectedAppUserId,
    subSelectedUserDetail?.user.id,
  ]);

  const runRequeueJob = useCallback(
    async (params: { jobId?: string; appUserId?: string }) => {
      if (!isAuthorized) return;
      setActionMessage(null);

      try {
        await adminRequeueSubscriptionJob({
          adminApiKey: adminApiKey.trim(),
          ...params,
        });
        setActionMessage("Job requeue 완료.");
        await Promise.all([
          loadSubscriptionOverview(),
          loadSubscriptionJobs(),
          loadSubUserContext(subSelectedAppUserId),
        ]);
      } catch (error) {
        setActionMessage(messageFromError(error));
      }
    },
    [
      adminApiKey,
      isAuthorized,
      loadSubUserContext,
      loadSubscriptionJobs,
      loadSubscriptionOverview,
      subSelectedAppUserId,
    ],
  );

  const loadWebhookDetail = useCallback(
    async (webhookId: string, withPayload: boolean) => {
      if (!isAuthorized) return;
      setWebhookDetailLoading(true);
      setWebhookDetailError(null);

      try {
        const response = await adminGetSubscriptionWebhookDetail({
          adminApiKey: adminApiKey.trim(),
          id: webhookId,
          includePayload: withPayload,
        });
        setWebhookDetail(response);
      } catch (error) {
        setWebhookDetail(null);
        setWebhookDetailError(messageFromError(error));
      } finally {
        setWebhookDetailLoading(false);
      }
    },
    [adminApiKey, isAuthorized],
  );

  useEffect(() => {
    if (!selectedWebhookId || !isAuthorized || activeTab !== "subscriptions") {
      return;
    }

    void loadWebhookDetail(selectedWebhookId, includePayload);
  }, [
    activeTab,
    includePayload,
    isAuthorized,
    loadWebhookDetail,
    selectedWebhookId,
  ]);

  const addCurationSection = useCallback(() => {
    setCurationSectionsDraft((current) => [
      ...current,
      {
        key: `section-${current.length + 1}`,
        title: `Section ${current.length + 1}`,
        description: "",
        articleSlugs: [],
        layout: "list",
      },
    ]);
  }, []);

  const removeCurationSection = useCallback((index: number) => {
    setCurationSectionsDraft((current) => current.filter((_, currentIndex) => currentIndex !== index));
  }, []);

  const moveCurationSection = useCallback((index: number, direction: -1 | 1) => {
    setCurationSectionsDraft((current) => {
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= current.length) {
        return current;
      }
      const next = current.slice();
      const [target] = next.splice(index, 1);
      next.splice(nextIndex, 0, target);
      return next;
    });
  }, []);

  const updateCurationSection = useCallback(
    (
      index: number,
      patch: Partial<AdminMagazineCurationSectionDTO> & {
        articleSlugsText?: string;
      },
    ) => {
      setCurationSectionsDraft((current) =>
        current.map((section, currentIndex) => {
          if (currentIndex !== index) {
            return section;
          }

          if (patch.articleSlugsText !== undefined) {
            const articleSlugs = patch.articleSlugsText
              .split("\n")
              .map((slug) => slug.trim().toLowerCase())
              .filter((slug) => slug.length > 0);
            return {
              ...section,
              ...patch,
              articleSlugs,
            };
          }

          return {
            ...section,
            ...patch,
          };
        }),
      );
    },
    [],
  );

  return (
    <div className="px-6 py-8 pb-20 text-white">
      <h1 className="font-['Cinzel:Regular',sans-serif] text-[28px] tracking-[0.08em]">ADMIN</h1>
      <p className="mt-2 text-[12px] text-white/60">
        Admin API Key는 exchange 요청에만 사용되고 sessionStorage에는 admin session token만 저장됩니다.
      </p>

      <div className="mt-5 grid gap-3">
        <input
          type="password"
          value={adminApiKeyInput}
          onChange={(event) => setAdminApiKeyInput(event.target.value)}
          placeholder="ADMIN_API_KEY"
          className="h-11 rounded-sm border border-white/20 bg-transparent px-3 text-[13px] outline-none"
        />
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              void saveAdminKey();
            }}
            className="h-10 px-4 rounded-sm border border-white/30 text-[12px]"
          >
            Exchange
          </button>
          <button
            type="button"
            onClick={() => {
              void clearAdminKey();
            }}
            className="h-10 px-4 rounded-sm border border-white/20 text-[12px] text-white/70"
          >
            Logout
          </button>
        </div>
      </div>

      <div className="mt-6 flex gap-2 border-b border-white/10 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("users")}
          className={`h-9 rounded-sm border px-3 text-[12px] ${
            activeTab === "users" ? "border-white/50 bg-white/10" : "border-white/20"
          }`}
        >
          Users
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("subscriptions")}
          className={`h-9 rounded-sm border px-3 text-[12px] ${
            activeTab === "subscriptions" ? "border-white/50 bg-white/10" : "border-white/20"
          }`}
        >
          Subscriptions
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("analytics")}
          className={`h-9 rounded-sm border px-3 text-[12px] ${
            activeTab === "analytics" ? "border-white/50 bg-white/10" : "border-white/20"
          }`}
        >
          Analytics
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("experiments")}
          className={`h-9 rounded-sm border px-3 text-[12px] ${
            activeTab === "experiments" ? "border-white/50 bg-white/10" : "border-white/20"
          }`}
        >
          Experiments
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("curation")}
          className={`h-9 rounded-sm border px-3 text-[12px] ${
            activeTab === "curation" ? "border-white/50 bg-white/10" : "border-white/20"
          }`}
        >
          Curation
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("support")}
          className={`h-9 rounded-sm border px-3 text-[12px] ${
            activeTab === "support" ? "border-white/50 bg-white/10" : "border-white/20"
          }`}
        >
          Support
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("ops")}
          className={`h-9 rounded-sm border px-3 text-[12px] ${
            activeTab === "ops" ? "border-white/50 bg-white/10" : "border-white/20"
          }`}
        >
          Ops
        </button>
      </div>

      {activeTab === "users" ? (
        <>
          <div className="mt-8 border-t border-white/10 pt-6">
            <h2 className="text-[14px] text-white/80">사용자 검색</h2>
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={q}
                onChange={(event) => setQ(event.target.value)}
                placeholder="email / userId / oauth id"
                className="flex-1 h-10 rounded-sm border border-white/20 bg-transparent px-3 text-[13px] outline-none"
              />
              <button
                type="button"
                onClick={() => void runSearch()}
                disabled={!isAuthorized || searching}
                className="h-10 px-4 rounded-sm border border-white/30 text-[12px] disabled:opacity-50"
              >
                {searching ? "검색중..." : "검색"}
              </button>
            </div>
            {searchError && <p className="mt-2 text-[12px] text-red-300/90">{searchError}</p>}
            <div className="mt-3 grid gap-2">
              {users.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedUserId(item.id)}
                  className={`text-left rounded-sm border px-3 py-2 text-[12px] ${
                    selectedUserId === item.id ? "border-white/55 bg-white/10" : "border-white/15 bg-white/[0.03]"
                  }`}
                >
                  <p>
                    {item.email ?? "(no-email)"} · {item.status}
                  </p>
                  <p className="mt-1 text-white/60 break-all">{item.id}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-8 border-t border-white/10 pt-6">
            <h2 className="text-[14px] text-white/80">유저 상세</h2>
            {detailLoading && <p className="mt-3 text-[12px] text-white/60">불러오는 중...</p>}
            {detailError && <p className="mt-3 text-[12px] text-red-300/90">{detailError}</p>}
            {detail && (
              <div className="mt-3 rounded-sm border border-white/15 bg-white/[0.03] p-3 text-[12px]">
                <p className="text-white/80 break-all">{detail.user.email ?? "(no-email)"}</p>
                <p className="mt-1 text-white/60 break-all">{detail.user.id}</p>
                {summaryText && <p className="mt-1 text-white/60">{summaryText}</p>}

                <div className="mt-4">
                  <p className="text-white/75">OAuth Accounts</p>
                  <ul className="mt-1 space-y-1 text-white/60">
                    {detail.oauthAccounts.length === 0 && <li>없음</li>}
                    {detail.oauthAccounts.map((oauth) => (
                      <li key={oauth.id}>
                        {oauth.provider} · {oauth.providerUserIdMasked}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-4">
                  <p className="text-white/75">Entitlements</p>
                  <ul className="mt-1 space-y-1 text-white/60">
                    {detail.entitlements.length === 0 && <li>없음</li>}
                    {detail.entitlements.map((entitlement) => (
                      <li key={entitlement.id}>
                        {entitlement.entitlementId} · {entitlement.status}
                        {entitlement.expiresAt ? ` · ${entitlement.expiresAt}` : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>

          <div className="mt-8 border-t border-white/10 pt-6">
            <h2 className="text-[14px] text-white/80">Entitlement 조치</h2>
            <div className="mt-3 grid gap-2">
              <input
                type="text"
                value={entitlementId}
                onChange={(event) => setEntitlementId(event.target.value)}
                placeholder="entitlement id (e.g. pro)"
                className="h-10 rounded-sm border border-white/20 bg-transparent px-3 text-[13px] outline-none"
              />
              <input
                type="text"
                value={entitlementExpiresAt}
                onChange={(event) => setEntitlementExpiresAt(event.target.value)}
                placeholder="expiresAt ISO(optional)"
                className="h-10 rounded-sm border border-white/20 bg-transparent px-3 text-[13px] outline-none"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void runGrant()}
                  disabled={!isAuthorized || !selectedUserEmail}
                  className="h-10 px-4 rounded-sm border border-white/30 text-[12px] disabled:opacity-50"
                >
                  Grant
                </button>
                <button
                  type="button"
                  onClick={() => void runRevoke()}
                  disabled={!isAuthorized || !selectedUserEmail}
                  className="h-10 px-4 rounded-sm border border-white/30 text-[12px] disabled:opacity-50"
                >
                  Revoke
                </button>
              </div>
            </div>
          </div>

          <div className="mt-8 border-t border-white/10 pt-6">
            <h2 className="text-[14px] text-white/80">Account Merge</h2>
            <div className="mt-3 grid gap-2">
              <input
                type="text"
                value={sourceUserId}
                onChange={(event) => setSourceUserId(event.target.value)}
                placeholder="sourceUserId"
                className="h-10 rounded-sm border border-white/20 bg-transparent px-3 text-[13px] outline-none"
              />
              <input
                type="text"
                value={targetUserId}
                onChange={(event) => setTargetUserId(event.target.value)}
                placeholder="targetUserId"
                className="h-10 rounded-sm border border-white/20 bg-transparent px-3 text-[13px] outline-none"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void runMerge(true)}
                  disabled={!isAuthorized || !sourceUserId.trim() || !targetUserId.trim()}
                  className="h-10 px-4 rounded-sm border border-white/30 text-[12px] disabled:opacity-50"
                >
                  Merge dryRun
                </button>
                <button
                  type="button"
                  onClick={() => void runMerge(false)}
                  disabled={!isAuthorized || !sourceUserId.trim() || !targetUserId.trim()}
                  className="h-10 px-4 rounded-sm border border-red-300/40 text-[12px] text-red-200 disabled:opacity-50"
                >
                  Merge execute
                </button>
              </div>
            </div>
          </div>
        </>
      ) : activeTab === "subscriptions" ? (
        <>
          <div className="mt-8 border-t border-white/10 pt-6">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] text-white/80">Overview</h2>
              <button
                type="button"
                onClick={() => void loadSubscriptionOverview()}
                disabled={!isAuthorized || subOverviewLoading}
                className="h-9 px-3 rounded-sm border border-white/30 text-[12px] disabled:opacity-50"
              >
                {subOverviewLoading ? "새로고침중..." : "새로고침"}
              </button>
            </div>
            {subOverviewError && <p className="mt-2 text-[12px] text-red-300/90">{subOverviewError}</p>}
            {subOverview && (
              <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-2 text-[12px]">
                <div className="rounded-sm border border-white/15 bg-white/[0.03] p-3">
                  <p className="text-white/60">Pending Jobs</p>
                  <p className="mt-1 text-[16px]">{subOverview.jobs.pending}</p>
                </div>
                <div className="rounded-sm border border-white/15 bg-white/[0.03] p-3">
                  <p className="text-white/60">Error Jobs</p>
                  <p className="mt-1 text-[16px]">{subOverview.jobs.error}</p>
                </div>
                <div className="rounded-sm border border-white/15 bg-white/[0.03] p-3">
                  <p className="text-white/60">Webhook 24h</p>
                  <p className="mt-1 text-[16px]">{subOverview.webhooks24h.total}</p>
                </div>
                <div className="rounded-sm border border-white/15 bg-white/[0.03] p-3">
                  <p className="text-white/60">Unauthorized 24h</p>
                  <p className="mt-1 text-[16px]">{subOverview.webhooks24h.unauthorized}</p>
                </div>
              </div>
            )}

            {subOverview && subOverview.lastErrors.length > 0 && (
              <div className="mt-4">
                <p className="text-[12px] text-white/70">최근 오류 TOP</p>
                <ul className="mt-2 space-y-2 text-[12px] text-white/70">
                  {subOverview.lastErrors.slice(0, 5).map((item) => (
                    <li key={`${item.kind}-${item.id}-${item.at}`} className="rounded-sm border border-white/10 px-3 py-2">
                      <p>
                        [{item.kind}] {item.id}
                      </p>
                      <p className="text-white/55">{formatDate(item.at)} · {item.message}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="mt-8 border-t border-white/10 pt-6">
            <h2 className="text-[14px] text-white/80">유저 기반 조회 / 복구</h2>
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={subUserQuery}
                onChange={(event) => setSubUserQuery(event.target.value)}
                placeholder="email / userId / oauth id"
                className="flex-1 h-10 rounded-sm border border-white/20 bg-transparent px-3 text-[13px] outline-none"
              />
              <button
                type="button"
                onClick={() => void runSubUserSearch()}
                disabled={!isAuthorized || subUserSearching}
                className="h-10 px-4 rounded-sm border border-white/30 text-[12px] disabled:opacity-50"
              >
                {subUserSearching ? "검색중..." : "검색"}
              </button>
            </div>
            {subUserSearchError && <p className="mt-2 text-[12px] text-red-300/90">{subUserSearchError}</p>}

            {subUserResults.length > 0 && (
              <div className="mt-3 grid gap-2">
                {subUserResults.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSubSelectedUserId(item.id)}
                    className={`text-left rounded-sm border px-3 py-2 text-[12px] ${
                      subSelectedUserId === item.id ? "border-white/55 bg-white/10" : "border-white/15 bg-white/[0.03]"
                    }`}
                  >
                    <p>
                      {item.email ?? "(no-email)"} · {item.status}
                    </p>
                    <p className="mt-1 text-white/60 break-all">{item.id}</p>
                  </button>
                ))}
              </div>
            )}

            {subSelectedUserLoading && <p className="mt-3 text-[12px] text-white/60">유저 정보 로딩중...</p>}
            {subSelectedUserError && <p className="mt-3 text-[12px] text-red-300/90">{subSelectedUserError}</p>}

            {subSelectedUserDetail && (
              <div className="mt-4 rounded-sm border border-white/15 bg-white/[0.03] p-3 text-[12px]">
                <p className="text-white/80 break-all">{subSelectedUserDetail.user.email ?? "(no-email)"}</p>
                <p className="mt-1 text-white/60 break-all">{subSelectedUserDetail.user.id}</p>
                <p className="mt-1 text-white/60">appUserId: {subSelectedAppUserId || "-"}</p>

                <div className="mt-3 rounded-sm border border-white/10 px-3 py-2">
                  <p className="text-white/70">서버 구독 상태 (pro)</p>
                  <p className="mt-1 text-white/85">
                    {subProEntitlement
                      ? `${subProEntitlement.status}${subProEntitlement.expiresAt ? ` · expires=${subProEntitlement.expiresAt}` : ""}${
                          subProEntitlement.sourceRef ? ` · source=${subProEntitlement.sourceRef}` : ""
                        }`
                      : "없음"}
                  </p>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void runEnqueueSync()}
                    className="h-9 px-3 rounded-sm border border-white/30 text-[12px]"
                  >
                    Enqueue Sync
                  </button>
                  <button
                    type="button"
                    onClick={() => void runSyncNow()}
                    className="h-9 px-3 rounded-sm border border-white/30 text-[12px]"
                  >
                    Sync Now
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void runRequeueJob({
                        appUserId: subSelectedAppUserId,
                      })
                    }
                    disabled={!subSelectedAppUserId}
                    className="h-9 px-3 rounded-sm border border-white/30 text-[12px] disabled:opacity-50"
                  >
                    Requeue Job
                  </button>
                </div>

                <div className="mt-4">
                  <p className="text-white/70">Sync Jobs (user)</p>
                  {userContextLoading && <p className="mt-1 text-white/55">로딩중...</p>}
                  {!userContextLoading && userJobs.length === 0 && (
                    <p className="mt-1 text-white/55">해당 appUserId의 잡이 없습니다.</p>
                  )}
                  <div className="mt-2 space-y-2">
                    {userJobs.map((job) => (
                      <div key={job.id} className="rounded-sm border border-white/10 p-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="break-all">{job.appUserId}</p>
                          <StatusBadge value={job.status} />
                        </div>
                        <p className="mt-1 text-white/55">attempts={job.attempts} · next={formatDate(job.nextRunAt)}</p>
                        {job.lastError && <p className="mt-1 text-red-200/90">{job.lastError}</p>}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-4">
                  <p className="text-white/70">Recent Webhooks (user)</p>
                  {!userContextLoading && userWebhooks.length === 0 && (
                    <p className="mt-1 text-white/55">해당 appUserId의 웹훅이 없습니다.</p>
                  )}
                  <div className="mt-2 space-y-2">
                    {userWebhooks.slice(0, 5).map((webhook) => (
                      <div key={webhook.id} className="rounded-sm border border-white/10 p-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="break-all">{webhook.eventId}</p>
                          <StatusBadge value={webhook.status} />
                        </div>
                        <p className="mt-1 text-white/55">
                          {webhook.eventType ?? "UNKNOWN"} · {formatDate(webhook.receivedAt)}
                        </p>
                        {webhook.summary && <p className="mt-1 text-white/60">{webhook.summary}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="mt-8 border-t border-white/10 pt-6">
            <h2 className="text-[14px] text-white/80">Sync Job 목록</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <select
                value={jobsStatusFilter}
                onChange={(event) =>
                  setJobsStatusFilter(event.target.value as "" | "pending" | "processing" | "done" | "error")
                }
                className="h-10 rounded-sm border border-white/20 bg-[#161616] px-3 text-[12px]"
              >
                <option value="">all status</option>
                <option value="pending">pending</option>
                <option value="processing">processing</option>
                <option value="error">error</option>
                <option value="done">done</option>
              </select>
              <input
                type="text"
                value={jobsQuery}
                onChange={(event) => setJobsQuery(event.target.value)}
                placeholder="appUserId or userId"
                className="h-10 rounded-sm border border-white/20 bg-transparent px-3 text-[12px] outline-none"
              />
              <button
                type="button"
                onClick={() => void loadSubscriptionJobs()}
                disabled={!isAuthorized || jobsLoading}
                className="h-10 px-4 rounded-sm border border-white/30 text-[12px] disabled:opacity-50"
              >
                {jobsLoading ? "로딩중..." : "조회"}
              </button>
            </div>
            {jobsError && <p className="mt-2 text-[12px] text-red-300/90">{jobsError}</p>}
            <div className="mt-3 space-y-2 text-[12px]">
              {jobs.map((job) => (
                <div key={job.id} className="rounded-sm border border-white/10 bg-white/[0.02] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="break-all">{job.appUserId}</p>
                    <StatusBadge value={job.status} />
                  </div>
                  <p className="mt-1 text-white/60">jobId={job.id}</p>
                  <p className="mt-1 text-white/60">attempts={job.attempts} · nextRunAt={formatDate(job.nextRunAt)}</p>
                  {job.lastError && <p className="mt-1 text-red-200/90">{job.lastError}</p>}
                  <div className="mt-2">
                    <button
                      type="button"
                      onClick={() => void runRequeueJob({ jobId: job.id })}
                      className="h-8 px-3 rounded-sm border border-white/30 text-[11px]"
                    >
                      Requeue
                    </button>
                  </div>
                </div>
              ))}
              {!jobsLoading && jobs.length === 0 && (
                <p className="text-white/55">조회된 sync job이 없습니다.</p>
              )}
            </div>
          </div>

          <div className="mt-8 border-t border-white/10 pt-6">
            <h2 className="text-[14px] text-white/80">Webhook 목록</h2>
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={webhooksQuery}
                onChange={(event) => setWebhooksQuery(event.target.value)}
                placeholder="eventId / appUserId / userId"
                className="flex-1 h-10 rounded-sm border border-white/20 bg-transparent px-3 text-[12px] outline-none"
              />
              <button
                type="button"
                onClick={() => void loadSubscriptionWebhooks()}
                disabled={!isAuthorized || webhooksLoading}
                className="h-10 px-4 rounded-sm border border-white/30 text-[12px] disabled:opacity-50"
              >
                {webhooksLoading ? "로딩중..." : "조회"}
              </button>
            </div>
            {webhooksError && <p className="mt-2 text-[12px] text-red-300/90">{webhooksError}</p>}

            <div className="mt-3 space-y-2 text-[12px]">
              {webhooks.map((webhook) => (
                <button
                  key={webhook.id}
                  type="button"
                  onClick={() => {
                    setSelectedWebhookId(webhook.id);
                    setIncludePayload(false);
                  }}
                  className={`w-full text-left rounded-sm border p-3 ${
                    selectedWebhookId === webhook.id
                      ? "border-white/50 bg-white/10"
                      : "border-white/10 bg-white/[0.02]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="break-all">{webhook.eventId}</p>
                    <StatusBadge value={webhook.status} />
                  </div>
                  <p className="mt-1 text-white/60">
                    {webhook.eventType ?? "UNKNOWN"} · {formatDate(webhook.receivedAt)}
                  </p>
                  {webhook.appUserId && <p className="mt-1 text-white/60">appUserId={webhook.appUserId}</p>}
                  {webhook.summary && <p className="mt-1 text-white/60">{webhook.summary}</p>}
                </button>
              ))}
              {!webhooksLoading && webhooks.length === 0 && (
                <p className="text-white/55">조회된 webhook 이벤트가 없습니다.</p>
              )}
            </div>

            {selectedWebhookId && (
              <div className="mt-4 rounded-sm border border-white/15 bg-white/[0.03] p-3 text-[12px]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-white/80">Webhook 상세</h3>
                  <label className="inline-flex items-center gap-2 text-[11px] text-white/70">
                    <input
                      type="checkbox"
                      checked={includePayload}
                      onChange={(event) => setIncludePayload(event.target.checked)}
                    />
                    payload 포함(민감정보 마스킹)
                  </label>
                </div>
                {webhookDetailLoading && <p className="mt-2 text-white/60">불러오는 중...</p>}
                {webhookDetailError && <p className="mt-2 text-red-300/90">{webhookDetailError}</p>}
                {webhookDetail && (
                  <div className="mt-2 space-y-1 text-white/70">
                    <p>eventId: {webhookDetail.eventId}</p>
                    <p>status: {webhookDetail.status}</p>
                    <p>receivedAt: {formatDate(webhookDetail.receivedAt)}</p>
                    <p>processedAt: {formatDate(webhookDetail.processedAt)}</p>
                    <p>appUserId: {webhookDetail.appUserId ?? "-"}</p>
                    <p>userId: {webhookDetail.userId ?? "-"}</p>
                    <p>summary: {webhookDetail.summary ?? "-"}</p>
                    {webhookDetail.error && <p className="text-red-200/90">error: {webhookDetail.error}</p>}
                    {includePayload && webhookDetail.payload !== undefined && (
                      <pre className="mt-2 max-h-48 overflow-auto rounded-sm border border-white/15 bg-black/20 p-2 text-[11px] text-white/70">
                        {JSON.stringify(webhookDetail.payload, null, 2)}
                      </pre>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      ) : activeTab === "analytics" ? (
        <>
          <div className="mt-8 border-t border-white/10 pt-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[14px] text-white/80">Analytics Overview (7d)</h2>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={analyticsEventNameFilter}
                  onChange={(event) => setAnalyticsEventNameFilter(event.target.value)}
                  placeholder="event name filter"
                  className="h-9 rounded-sm border border-white/20 bg-transparent px-3 text-[12px] outline-none"
                />
                <button
                  type="button"
                  onClick={() => void loadAnalyticsOverview()}
                  disabled={!isAuthorized || analyticsLoading}
                  className="h-9 px-3 rounded-sm border border-white/30 text-[12px] disabled:opacity-50"
                >
                  {analyticsLoading ? "새로고침중..." : "새로고침"}
                </button>
              </div>
            </div>

            {analyticsError && (
              <p className="mt-2 text-[12px] text-red-300/90">{analyticsError}</p>
            )}

            {analyticsOverview && (
              <>
                <div className="mt-3 grid grid-cols-2 md:grid-cols-3 gap-2 text-[12px]">
                  <div className="rounded-sm border border-white/15 bg-white/[0.03] p-3">
                    <p className="text-white/60">기간</p>
                    <p className="mt-1 text-[16px]">{analyticsOverview.periodDays}일</p>
                  </div>
                  <div className="rounded-sm border border-white/15 bg-white/[0.03] p-3">
                    <p className="text-white/60">총 이벤트</p>
                    <p className="mt-1 text-[16px]">
                      {analyticsOverview.daily.reduce((sum, day) => sum + day.eventCount, 0)}
                    </p>
                  </div>
                  <div className="rounded-sm border border-white/15 bg-white/[0.03] p-3">
                    <p className="text-white/60">평균 DAU</p>
                    <p className="mt-1 text-[16px]">
                      {Math.round(
                        analyticsOverview.daily.reduce((sum, day) => sum + day.dau, 0) /
                          Math.max(1, analyticsOverview.daily.length),
                      )}
                    </p>
                  </div>
                </div>

                <div className="mt-6">
                  <p className="text-[12px] text-white/70">일자별 이벤트/DAU</p>
                  <div className="mt-2 space-y-2 text-[12px]">
                    {analyticsOverview.daily.map((day) => (
                      <div
                        key={day.date}
                        className="rounded-sm border border-white/10 bg-white/[0.02] px-3 py-2 flex items-center justify-between gap-3"
                      >
                        <p className="text-white/70">{day.date}</p>
                        <p className="text-white/55">events={day.eventCount} · dau={day.dau}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-6">
                  <p className="text-[12px] text-white/70">Top Articles by Views (7d)</p>
                  <div className="mt-2 space-y-2 text-[12px]">
                    {analyticsOverview.topArticles.map((article) => (
                      <div
                        key={article.slug}
                        className="rounded-sm border border-white/10 bg-white/[0.02] px-3 py-2 flex items-center justify-between gap-3"
                      >
                        <p className="text-white/70 break-all">{article.slug}</p>
                        <p className="text-white/55">{article.views}</p>
                      </div>
                    ))}
                    {analyticsOverview.topArticles.length === 0 && (
                      <p className="text-white/55">최근 7일 article_view 이벤트가 없습니다.</p>
                    )}
                  </div>
                </div>

                <div className="mt-6">
                  <p className="text-[12px] text-white/70">Summary (최근 기본 기간)</p>
                  {analyticsSummary ? (
                    <>
                      <div className="mt-2 rounded-sm border border-white/10 bg-white/[0.02] px-3 py-2 text-[12px] text-white/70">
                        total={analyticsSummary.total}
                      </div>
                      <div className="mt-2 grid gap-2 md:grid-cols-2 text-[12px]">
                        <div className="rounded-sm border border-white/10 bg-white/[0.02] p-3">
                          <p className="text-white/70">By Name (Top)</p>
                          <div className="mt-2 space-y-1 text-white/60">
                            {analyticsSummary.byName.map((item) => (
                              <p key={item.name}>
                                {item.name} · {item.count}
                              </p>
                            ))}
                            {analyticsSummary.byName.length === 0 && (
                              <p className="text-white/55">집계 이벤트가 없습니다.</p>
                            )}
                          </div>
                        </div>
                        <div className="rounded-sm border border-white/10 bg-white/[0.02] p-3">
                          <p className="text-white/70">By Day</p>
                          <div className="mt-2 space-y-1 text-white/60">
                            {analyticsSummary.byDay.map((item) => (
                              <p key={item.day}>
                                {item.day} · {item.count}
                              </p>
                            ))}
                            {analyticsSummary.byDay.length === 0 && (
                              <p className="text-white/55">일자 집계가 없습니다.</p>
                            )}
                          </div>
                        </div>
                      </div>
                    </>
                  ) : (
                    <p className="mt-2 text-[12px] text-white/55">summary를 불러오지 못했습니다.</p>
                  )}
                </div>

                <div className="mt-6">
                  <p className="text-[12px] text-white/70">Recent Events</p>
                  <div className="mt-2 space-y-2 text-[12px]">
                    {analyticsEvents.map((event) => (
                      <div
                        key={event.id}
                        className="rounded-sm border border-white/10 bg-white/[0.02] px-3 py-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-white/75">{event.name}</p>
                          <p className="text-white/50">{formatDate(event.occurredAt)}</p>
                        </div>
                        <p className="mt-1 text-white/55">
                          subject={event.subjectType}
                          {event.route ? ` · route=${event.route}` : ""}
                          {event.requestId ? ` · requestId=${event.requestId}` : ""}
                        </p>
                      </div>
                    ))}
                    {!analyticsLoading && analyticsEvents.length === 0 && (
                      <p className="text-white/55">조회된 이벤트가 없습니다.</p>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </>
      ) : activeTab === "experiments" ? (
        <>
          <div className="mt-8 border-t border-white/10 pt-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[14px] text-white/80">Experiments</h2>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void loadExperimentsList()}
                  disabled={!isAuthorized || experimentsLoading}
                  className="h-9 px-3 rounded-sm border border-white/30 text-[12px] disabled:opacity-50"
                >
                  {experimentsLoading ? "로딩중..." : "목록 새로고침"}
                </button>
                <button
                  type="button"
                  onClick={() => resetExperimentEditor()}
                  className="h-9 px-3 rounded-sm border border-white/30 text-[12px]"
                >
                  새 Experiment
                </button>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <select
                value={experimentEnvFilter}
                onChange={(event) =>
                  setExperimentEnvFilter(event.target.value as "" | ExperimentEnv)
                }
                className="h-10 rounded-sm border border-white/20 bg-[#161616] px-3 text-[12px]"
              >
                <option value="">all env</option>
                <option value="staging">staging</option>
                <option value="production">production</option>
              </select>
              <select
                value={experimentStatusFilter}
                onChange={(event) =>
                  setExperimentStatusFilter(event.target.value as "" | ExperimentStatus)
                }
                className="h-10 rounded-sm border border-white/20 bg-[#161616] px-3 text-[12px]"
              >
                <option value="">all status</option>
                <option value="draft">draft</option>
                <option value="running">running</option>
                <option value="paused">paused</option>
                <option value="ended">ended</option>
              </select>
            </div>

            {experimentsError && (
              <p className="mt-2 text-[12px] text-red-300/90">{experimentsError}</p>
            )}

            <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
              <div className="space-y-2 text-[12px]">
                {experiments.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectExperimentForEdit(item)}
                    className={`w-full rounded-sm border px-3 py-2 text-left ${
                      experimentEditingId === item.id
                        ? "border-white/45 bg-white/10"
                        : "border-white/15 bg-white/[0.02]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-white/80">{item.key}</p>
                      <StatusBadge value={item.status} />
                    </div>
                    <p className="mt-1 text-white/60">
                      env={item.env} · updated={formatDate(item.updatedAt)}
                    </p>
                  </button>
                ))}
                {!experimentsLoading && experiments.length === 0 && (
                  <p className="text-white/55">표시할 experiment가 없습니다.</p>
                )}
              </div>

              <div className="rounded-sm border border-white/15 bg-white/[0.03] p-3 text-[12px]">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-white/80">
                    {experimentEditingId ? "Experiment 수정" : "Experiment 생성"}
                  </p>
                  {experimentEditingId && (
                    <button
                      type="button"
                      onClick={() => resetExperimentEditor()}
                      className="h-8 px-2 rounded-sm border border-white/25 text-[11px]"
                    >
                      새로 만들기
                    </button>
                  )}
                </div>

                <div className="mt-3 space-y-2">
                  <label className="block text-white/70">
                    Env
                    <select
                      value={experimentEnv}
                      onChange={(event) => setExperimentEnv(event.target.value as ExperimentEnv)}
                      disabled={Boolean(experimentEditingId)}
                      className="mt-1 h-10 w-full rounded-sm border border-white/20 bg-[#161616] px-3 text-[12px] disabled:opacity-60"
                    >
                      <option value="staging">staging</option>
                      <option value="production">production</option>
                    </select>
                  </label>
                  <label className="block text-white/70">
                    Key
                    <input
                      type="text"
                      value={experimentKey}
                      onChange={(event) => setExperimentKey(event.target.value)}
                      disabled={Boolean(experimentEditingId)}
                      className="mt-1 h-10 w-full rounded-sm border border-white/20 bg-transparent px-3 text-[12px] outline-none disabled:opacity-60"
                    />
                  </label>
                  <label className="block text-white/70">
                    Status
                    <select
                      value={experimentStatus}
                      onChange={(event) => setExperimentStatus(event.target.value as ExperimentStatus)}
                      className="mt-1 h-10 w-full rounded-sm border border-white/20 bg-[#161616] px-3 text-[12px]"
                    >
                      <option value="draft">draft</option>
                      <option value="running">running</option>
                      <option value="paused">paused</option>
                      <option value="ended">ended</option>
                    </select>
                  </label>
                  <label className="block text-white/70">
                    Description
                    <input
                      type="text"
                      value={experimentDescription}
                      onChange={(event) => setExperimentDescription(event.target.value)}
                      className="mt-1 h-10 w-full rounded-sm border border-white/20 bg-transparent px-3 text-[12px] outline-none"
                    />
                  </label>
                  <label className="block text-white/70">
                    Variants JSON
                    <textarea
                      value={experimentVariantsJson}
                      onChange={(event) => setExperimentVariantsJson(event.target.value)}
                      rows={12}
                      className="mt-1 w-full rounded-sm border border-white/20 bg-transparent px-3 py-2 text-[11px] outline-none"
                    />
                  </label>
                </div>

                <button
                  type="button"
                  onClick={() => void saveExperiment()}
                  disabled={!isAuthorized || experimentSaving}
                  className="mt-3 h-9 px-3 rounded-sm border border-white/30 text-[12px] disabled:opacity-50"
                >
                  {experimentSaving
                    ? "저장중..."
                    : experimentEditingId
                      ? "Experiment 저장"
                      : "Experiment 생성"}
                </button>
              </div>
            </div>
          </div>
        </>
      ) : activeTab === "curation" ? (
        <>
          <div className="mt-8 border-t border-white/10 pt-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[14px] text-white/80">Magazine Curation Editor</h2>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void loadMagazineList()}
                  disabled={!isAuthorized || magazinesLoading}
                  className="h-9 px-3 rounded-sm border border-white/30 text-[12px] disabled:opacity-50"
                >
                  {magazinesLoading ? "목록 로딩중..." : "목록 새로고침"}
                </button>
                <button
                  type="button"
                  onClick={() => void saveMagazineCuration()}
                  disabled={!isAuthorized || curationSaving || !selectedMagazineSlug.trim()}
                  className="h-9 px-3 rounded-sm border border-white/30 text-[12px] disabled:opacity-50"
                >
                  {curationSaving ? "저장중..." : "저장"}
                </button>
              </div>
            </div>

            <div className="mt-3 grid gap-2 md:grid-cols-[minmax(0,1fr)_auto]">
              <select
                value={selectedMagazineSlug}
                onChange={(event) => setSelectedMagazineSlug(event.target.value)}
                className="h-10 rounded-sm border border-white/20 bg-[#161616] px-3 text-[12px]"
              >
                <option value="">매거진 선택</option>
                {magazines.map((magazine) => (
                  <option key={magazine.id} value={magazine.slug}>
                    {magazine.slug} · {magazine.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={addCurationSection}
                disabled={!selectedMagazineSlug.trim()}
                className="h-10 px-4 rounded-sm border border-white/30 text-[12px] disabled:opacity-50"
              >
                섹션 추가
              </button>
            </div>

            {magazinesError && (
              <p className="mt-2 text-[12px] text-red-300/90">{magazinesError}</p>
            )}
            {curationError && (
              <p className="mt-2 text-[12px] text-red-300/90">{curationError}</p>
            )}
            {curationLoading && (
              <p className="mt-2 text-[12px] text-white/60">큐레이션 로딩중...</p>
            )}

            {curationData ? (
              <p className="mt-3 text-[12px] text-white/60">
                editing: {curationData.slug} · {curationData.title}
              </p>
            ) : null}

            <div className="mt-4 space-y-3">
              {curationSectionsDraft.map((section, index) => {
                const matchedSection = curationData?.sections.find(
                  (entry) => entry.key === section.key,
                );
                const storedCount = matchedSection?.articleSlugs?.length ?? 0;

                return (
                  <div
                    key={`${section.key}-${index}`}
                    className="rounded-sm border border-white/15 bg-white/[0.03] p-3 text-[12px]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-white/75">Section #{index + 1}</p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => moveCurationSection(index, -1)}
                          disabled={index === 0}
                          className="h-7 px-2 rounded-sm border border-white/25 text-[11px] disabled:opacity-40"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          onClick={() => moveCurationSection(index, 1)}
                          disabled={index === curationSectionsDraft.length - 1}
                          className="h-7 px-2 rounded-sm border border-white/25 text-[11px] disabled:opacity-40"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          onClick={() => removeCurationSection(index)}
                          className="h-7 px-2 rounded-sm border border-red-300/40 text-[11px] text-red-200"
                        >
                          삭제
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 grid gap-2 md:grid-cols-2">
                      <input
                        type="text"
                        value={section.key}
                        onChange={(event) =>
                          updateCurationSection(index, { key: event.target.value })
                        }
                        placeholder="section key"
                        className="h-9 rounded-sm border border-white/20 bg-transparent px-3 text-[12px] outline-none"
                      />
                      <input
                        type="text"
                        value={section.title}
                        onChange={(event) =>
                          updateCurationSection(index, { title: event.target.value })
                        }
                        placeholder="section title"
                        className="h-9 rounded-sm border border-white/20 bg-transparent px-3 text-[12px] outline-none"
                      />
                    </div>

                    <textarea
                      value={section.description ?? ""}
                      onChange={(event) =>
                        updateCurationSection(index, {
                          description: event.target.value,
                        })
                      }
                      rows={2}
                      placeholder="description (optional)"
                      className="mt-2 w-full rounded-sm border border-white/20 bg-transparent px-3 py-2 text-[12px] outline-none"
                    />

                    <div className="mt-2">
                      <select
                        value={section.layout ?? "list"}
                        onChange={(event) =>
                          updateCurationSection(index, {
                            layout: event.target.value as "list" | "grid" | "carousel",
                          })
                        }
                        className="h-9 rounded-sm border border-white/20 bg-[#161616] px-3 text-[12px]"
                      >
                        <option value="list">list</option>
                        <option value="grid">grid</option>
                        <option value="carousel">carousel</option>
                      </select>
                    </div>

                    <textarea
                      value={(section.articleSlugs ?? []).join("\n")}
                      onChange={(event) =>
                        updateCurationSection(index, {
                          articleSlugsText: event.target.value,
                        })
                      }
                      rows={5}
                      placeholder="article slug (one per line)"
                      className="mt-2 w-full rounded-sm border border-white/20 bg-transparent px-3 py-2 text-[12px] outline-none"
                    />
                    <p className="mt-2 text-[11px] text-white/50">
                      draft slugs: {(section.articleSlugs ?? []).length} · stored slugs: {storedCount}
                    </p>
                  </div>
                );
              })}
              {!curationLoading && curationSectionsDraft.length === 0 ? (
                <p className="text-[12px] text-white/55">
                  섹션이 없습니다. "섹션 추가"로 시작하세요.
                </p>
              ) : null}
            </div>
          </div>
        </>
      ) : activeTab === "support" ? (
        <SupportTicketsTab
          adminApiKey={adminApiKey.trim()}
          isAuthorized={isAuthorized}
          onActionMessage={setActionMessage}
        />
      ) : (
        <>
          <div className="mt-8 border-t border-white/10 pt-6">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] text-white/80">Ops Kill Switches</h2>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void loadOpsData()}
                  disabled={!isAuthorized || opsLoading}
                  className="h-9 px-3 rounded-sm border border-white/30 text-[12px] disabled:opacity-50"
                >
                  {opsLoading ? "새로고침중..." : "새로고침"}
                </button>
                <button
                  type="button"
                  onClick={() => void saveOpsSwitches()}
                  disabled={!isAuthorized || !opsSwitches || opsLoading}
                  className="h-9 px-3 rounded-sm border border-white/30 text-[12px] disabled:opacity-50"
                >
                  저장
                </button>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
              <a href="#ops-deletion-requests" className="rounded-sm border border-white/20 px-2 py-1 text-white/70">
                Deletion Requests
              </a>
              <a href="#ops-push-campaigns" className="rounded-sm border border-white/20 px-2 py-1 text-white/70">
                Push Campaigns
              </a>
              <a href="#ops-cron-runs" className="rounded-sm border border-white/20 px-2 py-1 text-white/70">
                Cron Runs
              </a>
            </div>

            {opsError && (
              <p className="mt-2 text-[12px] text-red-300/90">{opsError}</p>
            )}

            {opsSwitches && (
              <div className="mt-4 grid gap-3 text-[12px]">
                <label className="rounded-sm border border-white/15 bg-white/[0.03] px-3 py-2 flex items-center justify-between gap-3">
                  <span>Push Send 중단 (`KILL_PUSH_SEND`)</span>
                  <input
                    type="checkbox"
                    checked={opsSwitches.pushSend}
                    onChange={(event) =>
                      setOpsSwitches((current) =>
                        current
                          ? {
                              ...current,
                              pushSend: event.target.checked,
                            }
                          : current,
                      )
                    }
                  />
                </label>
                <label className="rounded-sm border border-white/15 bg-white/[0.03] px-3 py-2 flex items-center justify-between gap-3">
                  <span>Purchase 중단 (`KILL_PURCHASE`)</span>
                  <input
                    type="checkbox"
                    checked={opsSwitches.purchase}
                    onChange={(event) =>
                      setOpsSwitches((current) =>
                        current
                          ? {
                              ...current,
                              purchase: event.target.checked,
                            }
                          : current,
                      )
                    }
                  />
                </label>
                <label className="rounded-sm border border-white/15 bg-white/[0.03] px-3 py-2 flex items-center justify-between gap-3">
                  <span>Signup 중단 (`KILL_SIGNUP`)</span>
                  <input
                    type="checkbox"
                    checked={opsSwitches.signup}
                    onChange={(event) =>
                      setOpsSwitches((current) =>
                        current
                          ? {
                              ...current,
                              signup: event.target.checked,
                            }
                          : current,
                      )
                    }
                  />
                </label>
                <label className="rounded-sm border border-white/15 bg-white/[0.03] px-3 py-2 flex items-center justify-between gap-3">
                  <span>Analytics 수집 중단 (`KILL_ANALYTICS`)</span>
                  <input
                    type="checkbox"
                    checked={opsSwitches.analytics}
                    onChange={(event) =>
                      setOpsSwitches((current) =>
                        current
                          ? {
                              ...current,
                              analytics: event.target.checked,
                            }
                          : current,
                      )
                    }
                  />
                </label>
                <label className="rounded-sm border border-white/15 bg-white/[0.03] px-3 py-2 flex items-center justify-between gap-3">
                  <span>Maintenance Mode (`MAINTENANCE_MODE`)</span>
                  <input
                    type="checkbox"
                    checked={opsSwitches.maintenanceMode}
                    onChange={(event) =>
                      setOpsSwitches((current) =>
                        current
                          ? {
                              ...current,
                              maintenanceMode: event.target.checked,
                            }
                          : current,
                      )
                    }
                  />
                </label>
                <div className="rounded-sm border border-white/15 bg-white/[0.03] px-3 py-3">
                  <p className="text-white/70 mb-2">Maintenance Message (`MAINTENANCE_MESSAGE`)</p>
                  <textarea
                    value={opsSwitches.maintenanceMessage}
                    onChange={(event) =>
                      setOpsSwitches((current) =>
                        current
                          ? {
                              ...current,
                              maintenanceMessage: event.target.value.slice(0, 200),
                            }
                          : current,
                      )
                    }
                    rows={3}
                    className="w-full rounded-sm border border-white/20 bg-transparent px-3 py-2 text-[12px] outline-none"
                    placeholder="점검 중 안내 메시지"
                  />
                </div>
              </div>
            )}
          </div>

          <div id="ops-deletion-requests" className="mt-8 border-t border-white/10 pt-6">
            <h2 className="text-[14px] text-white/80">Ops Snapshot</h2>
            {opsSummary ? (
              <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-2 text-[12px]">
                <div className="rounded-sm border border-white/15 bg-white/[0.03] p-3">
                  <p className="text-white/60">Failed Webhooks</p>
                  <p className="mt-1 text-[16px]">{opsSummary.failedWebhooks}</p>
                </div>
                <div className="rounded-sm border border-white/15 bg-white/[0.03] p-3">
                  <p className="text-white/60">Deletion Requests</p>
                  <p className="mt-1 text-[16px]">{opsSummary.pendingDeletionRequests}</p>
                </div>
                <div className="rounded-sm border border-white/15 bg-white/[0.03] p-3">
                  <p className="text-white/60">Active Users</p>
                  <p className="mt-1 text-[16px]">{opsSummary.activeUsers}</p>
                </div>
                <div className="rounded-sm border border-white/15 bg-white/[0.03] p-3">
                  <p className="text-white/60">Active Sessions</p>
                  <p className="mt-1 text-[16px]">{opsSummary.activeSessions}</p>
                </div>
              </div>
            ) : (
              !opsLoading && <p className="mt-2 text-[12px] text-white/55">표시할 Ops 요약이 없습니다.</p>
            )}
          </div>

          <div id="ops-push-campaigns" className="mt-8 border-t border-white/10 pt-6">
            <h2 className="text-[14px] text-white/80">최근 계정 삭제 요청</h2>
            <div className="mt-3 space-y-2 text-[12px]">
              {opsDeletionRequests.map((item) => (
                <div key={item.id} className="rounded-sm border border-white/10 bg-white/[0.02] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="break-all">{item.email}</p>
                    <StatusBadge value={item.status} />
                  </div>
                  <p className="mt-1 text-white/60">{item.via} · {formatDate(item.requestedAt)}</p>
                </div>
              ))}
              {!opsLoading && opsDeletionRequests.length === 0 && (
                <p className="text-white/55">최근 계정 삭제 요청이 없습니다.</p>
              )}
            </div>
          </div>

          <div id="ops-cron-runs" className="mt-8 border-t border-white/10 pt-6">
            <h2 className="text-[14px] text-white/80">최근 푸시 캠페인</h2>
            <div className="mt-3 space-y-2 text-[12px]">
              {opsPushCampaigns.map((campaign) => (
                <div key={campaign.id} className="rounded-sm border border-white/10 bg-white/[0.02] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="break-all">{campaign.title}</p>
                    <StatusBadge value={campaign.status} />
                  </div>
                  <p className="mt-1 text-white/60">
                    {campaign.platform} · sent={campaign.sentCount} · fail={campaign.failCount}
                  </p>
                  <p className="mt-1 text-white/60">{formatDate(campaign.scheduledAt)}</p>
                </div>
              ))}
              {!opsLoading && opsPushCampaigns.length === 0 && (
                <p className="text-white/55">최근 푸시 캠페인이 없습니다.</p>
              )}
            </div>
          </div>

          <div className="mt-8 border-t border-white/10 pt-6">
            <h2 className="text-[14px] text-white/80">최근 Cron 실행</h2>
            <div className="mt-3 space-y-2 text-[12px]">
              {opsCronRuns.map((run) => (
                <div key={run.id} className="rounded-sm border border-white/10 bg-white/[0.02] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="break-all">{run.jobName}</p>
                    <StatusBadge value={run.status} />
                  </div>
                  <p className="mt-1 text-white/60">{formatDate(run.startedAt)}</p>
                  {run.error ? <p className="mt-1 text-red-200/90">{run.error}</p> : null}
                </div>
              ))}
              {!opsLoading && opsCronRuns.length === 0 && (
                <p className="text-white/55">최근 Cron 실행 이력이 없습니다.</p>
              )}
            </div>
          </div>
        </>
      )}

      {actionMessage && <p className="mt-6 text-[12px] text-white/75">{actionMessage}</p>}
    </div>
  );
}
