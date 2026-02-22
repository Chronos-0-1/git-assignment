import type { Platform, IapProductType } from "@prisma/client";

export interface VerifiedPurchase {
  platform: Platform;
  storeProductId: string;
  transactionId?: string;
  originalTransactionId?: string;
  purchaseToken?: string;
  purchaseDate: Date;
  expiresAt?: Date | null;
  isActive: boolean;
  rawPayload?: Record<string, unknown> | null;
}

export interface VerifyAppleInput {
  transactionId: string;
  storeProductId: string;
}

export interface VerifyGoogleInput {
  purchaseToken: string;
  storeProductId: string;
  packageName?: string;
  productType: IapProductType;
}
