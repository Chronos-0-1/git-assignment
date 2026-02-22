import { AdminApiError } from "./adminApiClient";

export function toKoreanDateTime(value?: string | null) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("ko-KR", { hour12: false });
}

export function toErrorText(error: unknown) {
  if (error instanceof AdminApiError) {
    return `${error.status} ${error.code ?? "API_ERROR"}: ${error.message}`;
  }
  if (error instanceof Error && error.message) {
    if (/failed to fetch|networkerror/i.test(error.message)) {
      return "네트워크 연결에 실패했습니다. 백엔드 서버(3201)와 API 주소 설정을 확인한 뒤 다시 시도해 주세요.";
    }
    return error.message;
  }
  return "요청 처리 중 오류가 발생했습니다.";
}

export function isEndpointUnsupported(error: unknown) {
  return error instanceof AdminApiError && error.status === 404;
}

export function isForbidden(error: unknown) {
  return error instanceof AdminApiError && error.status === 403;
}
