export interface PutObjectInput {
  key: string;
  body: Buffer;
  contentType: string;
}

export interface PutObjectResult {
  publicUrl: string;
}

export interface DeleteObjectInput {
  key: string;
}

export interface GetObjectInput {
  key: string;
}

export interface GetObjectResult {
  body: Buffer;
  contentType?: string;
}

export interface StorageDriver {
  putObject(input: PutObjectInput): Promise<PutObjectResult>;
  deleteObject(input: DeleteObjectInput): Promise<void>;
  getObject(input: GetObjectInput): Promise<GetObjectResult>;
  getPublicUrl?(key: string): string;
}
