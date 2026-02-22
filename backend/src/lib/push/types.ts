export interface PushOutboundMessage {
  title: string;
  body: string;
  data?: Record<string, string>;
}

export interface PushSendResult {
  ok: boolean;
  errorCode?: string;
  invalidToken?: boolean;
}

export interface PushDeviceSendTarget {
  id: string;
  provider: string;
  platform: string;
  token: string;
  userId: string | null;
}
