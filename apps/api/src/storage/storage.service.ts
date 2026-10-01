import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// Préfixes contenant des documents sensibles (pièces jointes de litige,
// tickets support, notes vocales — potentiellement pièces d'identité,
// coordonnées, plaintes détaillées) : jamais servis en lecture publique
// anonyme, uniquement via URL pré-signée à courte durée de vie et générée
// après vérification d'accès côté application (voir DisputesService /
// TicketsService). Les photos d'articles et avatars restent publiques —
// c'est leur usage prévu (fiches produit, profils visibles de tous).
const PRIVATE_KEY_PREFIXES = ["disputes/", "tickets/", "voice-notes/"];
const PRESIGNED_URL_TTL_SECONDS = 15 * 60;
const LEGACY_BASE_URLS = [
  "http://127.0.0.1:9000/katikati-photos",
  "http://localhost:9000/katikati-photos",
];

// Abstraction de stockage objet S3-compatible : MinIO en local, branchable sur
// un vrai provider (AWS S3, Cloudflare R2, DigitalOcean Spaces...) en prod via
// les seules variables d'environnement S3_*, sans changer le code appelant.
@Injectable()
export class StorageService {
  private readonly client: S3Client;
  // Client dédié aux URL pré-signées : doit utiliser l'endpoint PUBLIC (celui
  // que le navigateur peut atteindre), qui diffère de l'endpoint interne en
  // production (ex. http://minio:9000 côté réseau Docker vs. le domaine
  // public réel) — sinon la signature pointe vers une adresse injoignable
  // depuis l'extérieur.
  private readonly presignClient: S3Client;
  private readonly bucket: string;
  private readonly publicBaseUrl: string;

  constructor(private readonly config: ConfigService) {
    this.bucket = this.config.get<string>("s3.bucket")!;
    this.publicBaseUrl = this.config.get<string>("s3.publicBaseUrl")!;
    const credentials = {
      accessKeyId: this.config.get<string>("s3.accessKeyId")!,
      secretAccessKey: this.config.get<string>("s3.secretAccessKey")!,
    };
    const region = this.config.get<string>("s3.region");
    const forcePathStyle = this.config.get<boolean>("s3.forcePathStyle");
    this.client = new S3Client({
      endpoint: this.config.get<string>("s3.endpoint"),
      region,
      forcePathStyle,
      credentials,
    });
    this.presignClient = new S3Client({
      endpoint: new URL(this.publicBaseUrl).origin,
      region,
      forcePathStyle,
      credentials,
    });
  }

  async upload(key: string, body: Buffer, contentType: string): Promise<string> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    );
    return `${this.publicBaseUrl}/${key}`;
  }

  async delete(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }

  isPrivateKey(key: string): boolean {
    return PRIVATE_KEY_PREFIXES.some((prefix) => key.startsWith(prefix));
  }

  async getPresignedUrl(key: string, expiresInSeconds = PRESIGNED_URL_TTL_SECONDS): Promise<string> {
    return getSignedUrl(this.presignClient, new GetObjectCommand({ Bucket: this.bucket, Key: key }), {
      expiresIn: expiresInSeconds,
    });
  }

  // Reconvertit une URL stockée en base (issue de upload()) en clé S3 —
  // permet de repartir d'un champ `url` existant sans migration de schéma.
  keyFromUrl(url: string): string | null {
    if (!url.startsWith(`${this.publicBaseUrl}/`)) return null;
    return url.slice(this.publicBaseUrl.length + 1);
  }

  // Si l'URL pointe vers un préfixe privé, retourne une URL pré-signée
  // temporaire à la place de l'URL publique stockée ; sinon la renvoie telle
  // quelle (photos d'articles/avatars, publiques par conception).
  rewriteUrl(url: string): string {
    if (url.startsWith(`${this.publicBaseUrl}/`)) return url;
    for (const legacy of LEGACY_BASE_URLS) {
      if (url.startsWith(`${legacy}/`)) {
        return `${this.publicBaseUrl}/${url.slice(legacy.length + 1)}`;
      }
    }
    return url;
  }

  async toAccessibleUrl(url: string): Promise<string> {
    const rewritten = this.rewriteUrl(url);
    const key = this.keyFromUrl(rewritten);
    if (!key || !this.isPrivateKey(key)) return rewritten;
    return this.getPresignedUrl(key);
  }
}
