import {
  BadRequestException,
  Controller,
  Post,
  UploadedFile,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor, FilesInterceptor } from "@nestjs/platform-express";
import { Throttle } from "@nestjs/throttler";
import { randomUUID } from "crypto";
import sharp from "sharp";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { StorageService } from "../../storage/storage.service";
import { ApiTags } from "@nestjs/swagger";

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ALLOWED_AUDIO_MIME_TYPES = ["audio/webm", "audio/mp4", "audio/ogg", "audio/mpeg", "audio/wav"];
const MAX_PHOTOS_PER_UPLOAD = 8;
const MAX_FILE_SIZE_BYTES = 8 * 1024 * 1024;
const MAX_AUDIO_SIZE_BYTES = 10 * 1024 * 1024;
const MAX_DIMENSION_PX = 1600;
// WebP qualité 80 : environ 40 % plus léger que l'ancien JPEG qualité 82,
// sans différence visible (mesuré sur des photos réelles), et lu par tous les
// navigateurs actuels. L'AVIF compresse davantage mais prend ~2 s par photo à
// encoder sur le VPS. Comme tout encodage sharp, les métadonnées EXIF (dont la
// position GPS des photos de téléphone) sont retirées.
const WEBP_QUALITY = 80;
const AVATAR_SIZE_PX = 512;
// Visuels du site (carrousel, logo...) : plus grands que les photos
// d'articles car affichés en pleine largeur sur ordinateur.
const SITE_IMAGE_MAX_DIMENSION_PX = 2400;

// Plus strict que la limite globale (120/min) : chaque upload coûte du CPU
// (recompression sharp) et de l'espace de stockage — sans ce plafond dédié,
// un compte compromis pourrait saturer le disque en quelques secondes
// (jusqu'à 8 Mo × 8 fichiers par appel).
const UPLOAD_THROTTLE = { default: { limit: 20, ttl: 60_000 } };

@UseGuards(JwtAuthGuard)
@Throttle(UPLOAD_THROTTLE)
@ApiTags("Uploads")
@Controller("uploads")
export class UploadsController {
  constructor(private readonly storage: StorageService) {}

  @Post("article-photos")
  @UseInterceptors(
    FilesInterceptor("files", MAX_PHOTOS_PER_UPLOAD, { limits: { fileSize: MAX_FILE_SIZE_BYTES } }),
  )
  async uploadArticlePhotos(
    @UploadedFiles() files: Express.Multer.File[],
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const urls = await this.processAndUpload(files, `articles/${user.id}`);
    return { urls };
  }

  // Photos jointes à un signalement de litige (§7.7 — description et photos
  // obligatoires), comparées par l'admin aux photos publiées par le vendeur.
  @Post("dispute-photos")
  @UseInterceptors(
    FilesInterceptor("files", MAX_PHOTOS_PER_UPLOAD, { limits: { fileSize: MAX_FILE_SIZE_BYTES } }),
  )
  async uploadDisputePhotos(
    @UploadedFiles() files: Express.Multer.File[],
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const urls = await this.processAndUpload(files, `disputes/${user.id}`);
    // `url` (stable, à soumettre avec le litige) diffère de `previewUrl`
    // (pré-signée, pour l'aperçu immédiat) car ce préfixe est privé — voir
    // StorageService.
    const previewUrls = await Promise.all(urls.map((url) => this.storage.toAccessibleUrl(url)));
    return { urls, previewUrls };
  }

  // Photos jointes à un ticket support (message initial ou réponse).
  @Post("ticket-photos")
  @UseInterceptors(
    FilesInterceptor("files", MAX_PHOTOS_PER_UPLOAD, { limits: { fileSize: MAX_FILE_SIZE_BYTES } }),
  )
  async uploadTicketPhotos(
    @UploadedFiles() files: Express.Multer.File[],
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const urls = await this.processAndUpload(files, `tickets/${user.id}`);
    const previewUrls = await Promise.all(urls.map((url) => this.storage.toAccessibleUrl(url)));
    return { urls, previewUrls };
  }

  // Note vocale jointe à un ticket support — stockée telle quelle (pas de
  // recompression audio, contrairement aux photos).
  @Post("voice-note")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: MAX_AUDIO_SIZE_BYTES } }))
  async uploadVoiceNote(@UploadedFile() file: Express.Multer.File, @CurrentUser() user: AuthenticatedUser) {
    if (!file) {
      throw new BadRequestException("Aucun enregistrement envoyé.");
    }
    if (!ALLOWED_AUDIO_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException("Format audio non supporté.");
    }

    const extension = file.mimetype.split("/")[1]?.split(";")[0] ?? "webm";
    const key = `voice-notes/${user.id}/${randomUUID()}.${extension}`;
    const url = await this.storage.upload(key, file.buffer, file.mimetype);
    const previewUrl = await this.storage.toAccessibleUrl(url);
    return { url, previewUrl };
  }

  @Post("avatar")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: MAX_FILE_SIZE_BYTES } }))
  async uploadAvatar(@UploadedFile() file: Express.Multer.File, @CurrentUser() user: AuthenticatedUser) {
    if (!file) {
      throw new BadRequestException("Aucune photo envoyée.");
    }
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException("Format de fichier non supporté (JPEG, PNG ou WebP uniquement).");
    }

    const compressed = await sharp(file.buffer)
      .rotate()
      .resize({ width: AVATAR_SIZE_PX, height: AVATAR_SIZE_PX, fit: "cover" })
      .webp({ quality: WEBP_QUALITY })
      .toBuffer();

    const key = `avatars/${user.id}/${randomUUID()}.webp`;
    const url = await this.storage.upload(key, compressed, "image/webp");
    return { url };
  }

  // Images du site gérées par l'admin (logo, carrousel, pages de connexion).
  // WebP plutôt que JPEG : garde la transparence d'un logo PNG. Préfixe
  // site/ servi en lecture publique (voir minio-init).
  @Post("site-image")
  @UseGuards(RolesGuard)
  @Roles("SUPER_ADMIN")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: MAX_FILE_SIZE_BYTES } }))
  async uploadSiteImage(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException("Aucune image envoyée.");
    }
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException("Format de fichier non supporté (JPEG, PNG ou WebP uniquement).");
    }

    const compressed = await sharp(file.buffer)
      .rotate()
      .resize({
        width: SITE_IMAGE_MAX_DIMENSION_PX,
        height: SITE_IMAGE_MAX_DIMENSION_PX,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 85 })
      .toBuffer();

    const url = await this.storage.upload(`site/${randomUUID()}.webp`, compressed, "image/webp");
    return { url };
  }

  private async processAndUpload(files: Express.Multer.File[], keyPrefix: string) {
    if (!files || files.length === 0) {
      throw new BadRequestException("Aucune photo envoyée.");
    }
    for (const file of files) {
      if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
        throw new BadRequestException(
          "Format de fichier non supporté (JPEG, PNG ou WebP uniquement).",
        );
      }
    }

    return Promise.all(
      files.map(async (file) => {
        const compressed = await sharp(file.buffer)
          .rotate()
          .resize({
            width: MAX_DIMENSION_PX,
            height: MAX_DIMENSION_PX,
            fit: "inside",
            withoutEnlargement: true,
          })
          .webp({ quality: WEBP_QUALITY })
          .toBuffer();

        const key = `${keyPrefix}/${randomUUID()}.webp`;
        return this.storage.upload(key, compressed, "image/webp");
      }),
    );
  }
}
