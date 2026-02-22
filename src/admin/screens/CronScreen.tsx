import { FormEvent, useEffect, useState } from "react";
import { listCronRuns, runCronJob } from "../adminApiClient";
import type { CronJobName, CronRunItem, CronRunStatus, PageInfo } from "../types";
import { isEndpointUnsupported, isForbidden, toErrorText, toKoreanDateTime } from "../utils";

const JOB_OPTIONS: CronJobName[] = [
  "cleanup_rate_limits",
  "cleanup_audit_logs",
  "cleanup_webhook_events",
  "reconcile_entitlements_batch",
  "publish_scheduled_articles",
];

const INITIAL_PAGE_INFO: PageInfo = {
  page: 1,
  pageSize: 20,
  totalItems: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPreviousPage: false,
};

export function CronScreen() {
  const [jobName, setJobName] = useState<CronJobName>("cleanup_rate_limits");
  const [force, setForce] = useState(false);
  const [runLoading, setRunLoading] = useState(false);
  const [runStatus, setRunStatus] = useState<string | null>(null);

  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [unsupported, setUnsupported] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  const [items, setItems] = useState<CronRunItem[]>([]);
  const [pageInfo, setPageInfo] = useState<PageInfo>(INITIAL_PAGE_INFO);
  const [statusFilter, setStatusFilter] = useState<"" | CronRunStatus>("");
  const [page, setPage] = useState(1);

  const loadRuns = async () => {
    setListLoading(true);
    setListError(null);
    setUnsupported(false);
    setForbidden(false);
    try {
      const response = await listCronRuns({
        status: statusFilter || undefined,
        page,
        pageSize: 20,
      });
      setItems(response.items);
      setPageInfo(response.pageInfo);
    } catch (err) {
      setItems([]);
      setPageInfo(INITIAL_PAGE_INFO);
      if (isEndpointUnsupported(err)) {
        setUnsupported(true);
      } else if (isForbidden(err)) {
        setForbidden(true);
      } else {
        setListError(toErrorText(err));
      }
    } finally {
      setListLoading(false);
    }
  };

  useEffect(() => {
    void loadRuns();
  }, [page, statusFilter]);

  const handleRunCron = async (event: FormEvent) => {
    event.preventDefault();
    setRunLoading(true);
    setRunStatus(null);
    setListError(null);
    try {
      const response = await runCronJob(jobName, force);
      setRunStatus(`실행 결과: ${response.status} (runId: ${response.runId ?? "-"})`);
      await loadRuns();
    } catch (err) {
      setRunStatus(toErrorText(err));
    } finally {
      setRunLoading(false);
    }
  };

  return (
    <section className="admin-screen">
      <h2>Cron</h2>
      <p className="admin-muted">
        수동 실행은 admin 권한이 필요합니다. force 실행 시 같은 윈도우에서도 재실행됩니다.
      </p>

      <form className="admin-filter-grid" onSubmit={(event) => void handleRunCron(event)}>
        <label htmlFor="cron-job-name">Job Name</label>
        <select
          id="cron-job-name"
          value={jobName}
          onChange={(event) => setJobName(event.target.value as CronJobName)}
          aria-label="Cron job name"
        >
          {JOB_OPTIONS.map((job) => (
            <option key={job} value={job}>
              {job}
            </option>
          ))}
        </select>

        <label htmlFor="cron-force-run">
          <input
            id="cron-force-run"
            type="checkbox"
            checked={force}
            onChange={(event) => setForce(event.target.checked)}
            aria-label="Force cron run"
          />
          Force
        </label>

        <button type="submit" disabled={runLoading} aria-label="Run cron job">
          {runLoading ? "실행 중..." : "Run Cron Job"}
        </button>
      </form>

      {runStatus ? <p className="admin-ok">{runStatus}</p> : null}
      {listError ? <p className="admin-error">{listError}</p> : null}
      {unsupported ? <p className="admin-muted">backend에서 cron endpoint가 아직 없습니다.</p> : null}
      {forbidden ? <p className="admin-muted">현재 토큰은 cron 조회/실행 권한이 없습니다(403).</p> : null}

      <div className="admin-filter-row">
        <label htmlFor="cron-status-filter">Status</label>
        <select
          id="cron-status-filter"
          value={statusFilter}
          onChange={(event) => {
            setPage(1);
            setStatusFilter(event.target.value as "" | CronRunStatus);
          }}
          aria-label="Filter cron runs by status"
        >
          <option value="">All</option>
          <option value="RUNNING">RUNNING</option>
          <option value="SUCCESS">SUCCESS</option>
          <option value="FAILED">FAILED</option>
          <option value="SKIPPED">SKIPPED</option>
        </select>
      </div>

      {listLoading ? <p className="admin-muted">Cron run 목록을 불러오는 중...</p> : null}
      {!unsupported && !forbidden ? (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Job</th>
                <th>Status</th>
                <th>Window</th>
                <th>Started</th>
                <th>Finished</th>
                <th>Error</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>{item.jobName}</td>
                  <td>{item.status}</td>
                  <td>{item.windowKey}</td>
                  <td>{toKoreanDateTime(item.startedAt)}</td>
                  <td>{toKoreanDateTime(item.finishedAt)}</td>
                  <td>{item.error ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {!unsupported && !forbidden ? (
        <div className="admin-pagination">
          <button
            type="button"
            onClick={() => setPage((prev) => Math.max(1, prev - 1))}
            disabled={!pageInfo.hasPreviousPage}
            aria-label="Previous cron runs page"
          >
            Prev
          </button>
          <span>
            {pageInfo.page} / {pageInfo.totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage((prev) => prev + 1)}
            disabled={!pageInfo.hasNextPage}
            aria-label="Next cron runs page"
          >
            Next
          </button>
        </div>
      ) : null}
    </section>
  );
}
