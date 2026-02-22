import { verifyIapPurchase, type IapVerifyInput } from "../../lib/api";

export async function verifyPurchase(input: IapVerifyInput) {
  return verifyIapPurchase(input);
}

