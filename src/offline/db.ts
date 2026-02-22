import { openDB, type DBSchema, type IDBPDatabase } from "idb";

export const OFFLINE_DB_NAME = "arte_offline";
export const OFFLINE_DB_VERSION = 1;

export interface SavedArticleRecord {
  slug: string;
  savedAt: number;
  updatedAt: number;
  title: string;
  dek?: string;
  magazineSlug?: string;
  cover?: {
    url: string;
    alt?: string;
  };
  articleJson: string;
}

export interface SavedAssetRecord {
  url: string;
  contentType: string;
  blob: Blob;
  savedAt: number;
  sizeBytes: number;
}

export interface ReadingProgressRecord {
  slug: string;
  progress: number;
  updatedAt: number;
}

interface ArteOfflineDB extends DBSchema {
  saved_articles: {
    key: string;
    value: SavedArticleRecord;
    indexes: {
      "by-savedAt": number;
      "by-updatedAt": number;
    };
  };
  saved_assets: {
    key: string;
    value: SavedAssetRecord;
    indexes: {
      "by-savedAt": number;
    };
  };
  reading_progress: {
    key: string;
    value: ReadingProgressRecord;
    indexes: {
      "by-updatedAt": number;
    };
  };
}

let dbPromise: Promise<IDBPDatabase<ArteOfflineDB>> | null = null;

export function getOfflineDb() {
  if (!dbPromise) {
    dbPromise = openDB<ArteOfflineDB>(OFFLINE_DB_NAME, OFFLINE_DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("saved_articles")) {
          const savedArticles = db.createObjectStore("saved_articles", {
            keyPath: "slug",
          });
          savedArticles.createIndex("by-savedAt", "savedAt");
          savedArticles.createIndex("by-updatedAt", "updatedAt");
        }

        if (!db.objectStoreNames.contains("saved_assets")) {
          const savedAssets = db.createObjectStore("saved_assets", {
            keyPath: "url",
          });
          savedAssets.createIndex("by-savedAt", "savedAt");
        }

        if (!db.objectStoreNames.contains("reading_progress")) {
          const readingProgress = db.createObjectStore("reading_progress", {
            keyPath: "slug",
          });
          readingProgress.createIndex("by-updatedAt", "updatedAt");
        }
      },
    });
  }

  return dbPromise;
}
