import { sendApnsPush } from "@/lib/push/apns";
import { sendFcmPush } from "@/lib/push/fcm";
import type {
  PushDeviceSendTarget,
  PushOutboundMessage,
  PushSendResult,
} from "@/lib/push/types";

export async function sendPushToDevice(
  device: PushDeviceSendTarget,
  message: PushOutboundMessage,
): Promise<PushSendResult> {
  const provider = device.provider.trim().toLowerCase();

  try {
    if (provider === "fcm") {
      return await sendFcmPush(device.token, message);
    }

    if (provider === "apns") {
      return await sendApnsPush(device.token, message);
    }

    return {
      ok: false,
      errorCode: "UNSUPPORTED_PROVIDER",
      invalidToken: false,
    };
  } catch {
    return {
      ok: false,
      errorCode: "PUSH_SEND_FAILED",
      invalidToken: false,
    };
  }
}
