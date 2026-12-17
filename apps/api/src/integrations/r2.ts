import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'node:crypto';
import sharp, { type Metadata } from 'sharp';

export interface R2Config {
  R2_ACCOUNT_ID: string;
  R2_ACCESS_KEY: string;
  R2_SECRET: string;
  R2_BUCKET: string;
  R2_PUBLIC_URL?: string | undefined;
}

/** Formatos aceitos na entrada. SVG fica de fora (pode carregar script). */
export const ACCEPTED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
] as const;
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

export class ImageRejected extends Error {}

/**
 * Converte qualquer imagem aceita em WebP, remove metadados (EXIF/GPS) e limita a dimensão.
 * O conteúdo é verificado pelo próprio sharp, não pela extensão nem pelo Content-Type enviado.
 */
export async function toWebp(
  input: Buffer,
  maxSide = 1600,
): Promise<{ data: Buffer; width: number; height: number }> {
  if (input.byteLength > MAX_UPLOAD_BYTES) throw new ImageRejected('Imagem maior que 8 MB');
  let meta: Metadata;
  try {
    meta = await sharp(input).metadata();
  } catch {
    throw new ImageRejected('Arquivo não é uma imagem válida');
  }
  const allowed = ['jpeg', 'png', 'webp', 'gif', 'heif', 'avif'];
  if (!meta.format || !allowed.includes(meta.format))
    throw new ImageRejected(`Formato não aceito: ${meta.format ?? 'desconhecido'}`);
  const { data, info } = await sharp(input)
    .rotate()
    .resize({ width: maxSide, height: maxSide, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

export function createR2(cfg: R2Config) {
  const client = new S3Client({
    region: 'auto',
    endpoint: `https://${cfg.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: cfg.R2_ACCESS_KEY, secretAccessKey: cfg.R2_SECRET },
  });

  return {
    client,
    bucket: cfg.R2_BUCKET,
    publicUrl(key: string) {
      return cfg.R2_PUBLIC_URL ? `${cfg.R2_PUBLIC_URL.replace(/\/$/, '')}/${key}` : null;
    },
    async putObject(key: string, body: Buffer, contentType: string) {
      await client.send(
        new PutObjectCommand({ Bucket: cfg.R2_BUCKET, Key: key, Body: body, ContentType: contentType }),
      );
      return key;
    },
    /** Recebe a imagem, converte para WebP e grava em `<prefix>/<uuid>.webp`. */
    async putImage(prefix: string, input: Buffer) {
      const img = await toWebp(input);
      const key = `${prefix.replace(/\/$/, '')}/${randomUUID()}.webp`;
      await this.putObject(key, img.data, 'image/webp');
      return { key, width: img.width, height: img.height, url: this.publicUrl(key) };
    },
    /** URL temporária de leitura (para objetos privados, ex.: backups e provas). */
    async signedGetUrl(key: string, expiresIn = 300) {
      return getSignedUrl(client, new GetObjectCommand({ Bucket: cfg.R2_BUCKET, Key: key }), { expiresIn });
    },
  };
}
export type R2 = ReturnType<typeof createR2>;
