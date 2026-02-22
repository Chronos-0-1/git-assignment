export type IapStore = "app_store" | "play_store" | null;

export interface EntitlementState {
  active: boolean;
  expiresAt?: string | null;
  productId?: string | null;
  store?: IapStore;
  managementUrl?: string | null;
  customerInfo?: unknown;
}

export interface OfferingPackage {
  id: string;
  title: string;
  description: string;
  priceString: string;
  productId: string;
  period?: string | null;
}

export interface IapAdapter {
  init(appUserId?: string): Promise<void>;
  getEntitlementState(): Promise<EntitlementState>;
  getPackages(): Promise<OfferingPackage[]>;
  purchase(packageId: string): Promise<EntitlementState>;
  restore(): Promise<EntitlementState>;
  logIn(appUserId: string): Promise<void>;
  logOut(): Promise<void>;
  setCustomerInfoListener?: (
    onUpdate: (next: EntitlementState) => void,
  ) => Promise<() => Promise<void>>;
}
