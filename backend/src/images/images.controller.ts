import { Controller, HttpCode, HttpStatus, Post, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { FileInterceptor } from '@nestjs/platform-express';
import type { AdministrateurPublic } from '../auth-admin/auth-admin.service.js';
import { AdminConnecte, Roles } from '../auth-admin/decorateurs.js';
import { DOSSIERS, IMAGE_TAILLE_MAX, ImagesService, type DossierImages } from './images.service.js';

/** Administrateur (publications, dossiers) et partenaire (photo à la réception). */
@Roles('admin', 'partenaire')
@Controller('admin/images')
export class ImagesController {
  constructor(private readonly images: ImagesService) {}

  /** POST /api/admin/images?dossier=colis (photos des dossiers) (multipart/form-data, champ « image ») → { url } */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @UseInterceptors(
    FileInterceptor('image', {
      // Gardé en mémoire (jamais écrit sur le disque) ; au-delà de la limite, multer coupe l'envoi
      limits: { fileSize: IMAGE_TAILLE_MAX, files: 1 },
    }),
  )
  televerser(
    @UploadedFile() fichier: Express.Multer.File | undefined,
    @AdminConnecte() admin: AdministrateurPublic,
    @Query('dossier') dossier?: string,
  ) {
    // Le partenaire n'envoie que des photos de marchandise
    const d: DossierImages =
      admin.role !== 'admin' ? 'colis' : dossier && dossier in DOSSIERS ? (dossier as DossierImages) : 'publications';
    return this.images.televerser(fichier, d);
  }
}
