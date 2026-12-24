import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  Post,
  Put,
  Query,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import type { AdministrateurPublic } from '../auth-admin/auth-admin.service.js';
import { AdminConnecte, Roles, TOUS_LES_ROLES } from '../auth-admin/decorateurs.js';
import type { SessionVisiteur } from '../auth-visiteur/auth-visiteur.service.js';
import { GardeVisiteur, VisiteurConnecte } from '../auth-visiteur/garde-visiteur.js';
import {
  CommercialDto,
  CreationDossierDto,
  EmailClientDto,
  FiltresDossiersDto,
  ImportationDto,
  PartenaireDto,
  ShippingMarkDto,
  SuiviDto,
} from './dossiers.dto.js';
import { TypePiece } from '../generated/prisma/client.js';
import { DossiersService, PIECE_TAILLE_MAX } from './dossiers.service.js';
import { ROLES_DOSSIERS, ROLES_SECTION } from './dossiers.statut.js';

/** Équipes qui déposent des pièces : commercial (devis, validation du client), partenaire (réception) et importation (pièce jointe). */
const ROLES_PIECES = [...new Set([...ROLES_SECTION.commercial, ...ROLES_SECTION.partenaire, ...ROLES_SECTION.importation])];

/** Espace client : le client connecté ne voit que ses propres dossiers. */
@Controller('espace-client/dossiers')
@UseGuards(GardeVisiteur)
export class EspaceClientDossiersController {
  constructor(private readonly dossiers: DossiersService) {}

  /** GET /api/espace-client/dossiers?statut=&pays_id= */
  @Get()
  lister(@VisiteurConnecte() session: SessionVisiteur, @Query() filtres: FiltresDossiersDto) {
    return this.dossiers.listerPourClient(session.utilisateur.id, filtres);
  }
}

/**
 * Back-office : chaque partie prenante remplit sa grande étape (commercial, partenaire, importation) ;
 * l'administrateur peut tout faire. Le modérateur ne fait que consulter la liste (tableau « Suivi des dossiers »).
 */
@Roles(...ROLES_DOSSIERS)
@Controller('admin')
export class AdminDossiersController {
  constructor(private readonly dossiers: DossiersService) {}

  /** GET /api/admin/dossiers?recherche=&statut=&pays_id= (lecture : tous les rôles, pour le suivi des dossiers) */
  @Roles(...TOUS_LES_ROLES)
  @Get('dossiers')
  lister(@Query() filtres: FiltresDossiersDto, @AdminConnecte() moi: AdministrateurPublic) {
    return this.dossiers.listerAdmin(filtres, moi);
  }

  /** GET /api/admin/clients : les clients inscrits avec le formulaire de l'espace client. */
  @Roles(...ROLES_SECTION.commercial)
  @Get('clients')
  clients() {
    return this.dossiers.listerClients();
  }

  /** GET /api/admin/clients/par-email/:email : le client d'un e-mail (404 : nouveau client). */
  @Roles(...ROLES_SECTION.commercial)
  @Get('clients/par-email/:email')
  clientParEmail(@Param('email') email: string) {
    return this.dossiers.clientParEmail(email);
  }

  /** GET /api/admin/clients/KOTO-QCM : le client d'un shipping mark. */
  @Roles(...ROLES_SECTION.commercial)
  @Get('clients/:shippingMark')
  client(@Param('shippingMark') shippingMark: string) {
    return this.dossiers.clientParShippingMark(shippingMark);
  }

  /** PUT /api/admin/clients/:id/shipping-mark  { shipping_mark, notifier } : attribué par l'équipe commerciale. */
  @Roles(...ROLES_SECTION.commercial)
  @Put('clients/:id/shipping-mark')
  shippingMark(@Param('id', ParseIntPipe) id: number, @Body() dto: ShippingMarkDto) {
    return this.dossiers.attribuerShippingMark(id, dto);
  }

  /** POST /api/admin/clients/:id/invitation : renvoie le lien « Créez votre mot de passe » (client pas encore activé). */
  @Roles(...ROLES_SECTION.commercial)
  @Post('clients/:id/invitation')
  @HttpCode(HttpStatus.OK)
  renvoyerInvitation(@Param('id', ParseIntPipe) id: number) {
    return this.dossiers.renvoyerInvitation(id);
  }

  /** PUT /api/admin/clients/:id/email  { email } : corrige l'e-mail (client pas encore activé) et lui envoie le lien. */
  @Roles(...ROLES_SECTION.commercial)
  @Put('clients/:id/email')
  modifierEmail(@Param('id', ParseIntPipe) id: number, @Body() dto: EmailClientDto) {
    return this.dossiers.modifierEmail(id, dto);
  }

  /** POST /api/admin/dossiers : crée le client s'il n'existe pas (même transaction) et lui envoie le lien d'invitation. */
  @Roles(...ROLES_SECTION.commercial)
  @Post('dossiers')
  creer(@Body() dto: CreationDossierDto, @AdminConnecte() moi: AdministrateurPublic) {
    return this.dossiers.creer(dto, moi);
  }

  /** PUT /api/admin/dossiers/:id/commercial */
  @Roles(...ROLES_SECTION.commercial)
  @Put('dossiers/:id/commercial')
  commercial(@Param('id', ParseIntPipe) id: number, @Body() dto: CommercialDto, @AdminConnecte() moi: AdministrateurPublic) {
    return this.dossiers.enregistrerCommercial(id, dto, moi);
  }

  /**
   * POST /api/admin/dossiers/:id/pieces/devis|validation_client|reception|importation (multipart, champ « fichier » : PDF, JPG ou PNG, 5 Mo).
   * Chaque pièce est déposée par l'équipe de sa grande étape (vérifié par le service).
   */
  @Roles(...ROLES_PIECES)
  @Post('dossiers/:id/pieces/:type')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  // Gardé en mémoire (jamais écrit sur le disque) ; au-delà de la limite, multer coupe l'envoi
  @UseInterceptors(FileInterceptor('fichier', { limits: { fileSize: PIECE_TAILLE_MAX, files: 1 } }))
  deposerPiece(
    @Param('id', ParseIntPipe) id: number,
    @Param('type', new ParseEnumPipe(TypePiece)) type: TypePiece,
    @UploadedFile() fichier: Express.Multer.File | undefined,
    @AdminConnecte() moi: AdministrateurPublic,
  ) {
    return this.dossiers.deposerPiece(id, type, fichier, moi);
  }

  /** DELETE /api/admin/dossiers/:id/pieces/:type : le statut recule si la pièce était nécessaire. */
  @Roles(...ROLES_PIECES)
  @Delete('dossiers/:id/pieces/:type')
  retirerPiece(
    @Param('id', ParseIntPipe) id: number,
    @Param('type', new ParseEnumPipe(TypePiece)) type: TypePiece,
    @AdminConnecte() moi: AdministrateurPublic,
  ) {
    return this.dossiers.retirerPiece(id, type, moi);
  }

  /**
   * GET /api/admin/dossiers/:id/pieces/:type : ouvre la pièce dans le navigateur (équipe des dossiers seulement).
   * Avec ?telecharger=1, le navigateur l'enregistre sous son nom d'origine.
   */
  @Get('dossiers/:id/pieces/:type')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async lirePiece(
    @Param('id', ParseIntPipe) id: number,
    @Param('type', new ParseEnumPipe(TypePiece)) type: TypePiece,
    @AdminConnecte() moi: AdministrateurPublic,
    @Query('telecharger') telecharger?: string,
  ) {
    const p = await this.dossiers.lirePiece(id, type, moi);
    const mode = telecharger === '1' ? 'attachment' : 'inline';
    return new StreamableFile(Buffer.from(p.contenu), {
      type: p.type_mime,
      disposition: `${mode}; filename="piece-${type}"; filename*=UTF-8''${encodeURIComponent(p.nom_fichier)}`,
      length: p.taille,
    });
  }

  /** PUT /api/admin/dossiers/:id/partenaire (partenaire : dossiers de ses pays seulement) */
  @Roles(...ROLES_SECTION.partenaire)
  @Put('dossiers/:id/partenaire')
  partenaire(@Param('id', ParseIntPipe) id: number, @Body() dto: PartenaireDto, @AdminConnecte() moi: AdministrateurPublic) {
    return this.dossiers.enregistrerPartenaire(id, dto, moi);
  }

  /** PUT /api/admin/dossiers/:id/importation */
  @Roles(...ROLES_SECTION.importation)
  @Put('dossiers/:id/importation')
  importation(@Param('id', ParseIntPipe) id: number, @Body() dto: ImportationDto, @AdminConnecte() moi: AdministrateurPublic) {
    return this.dossiers.enregistrerImportation(id, dto, moi);
  }

  /** PUT /api/admin/dossiers/:id/suivi  { arrivee_estimee, information } */
  @Put('dossiers/:id/suivi')
  suivi(@Param('id', ParseIntPipe) id: number, @Body() dto: SuiviDto, @AdminConnecte() moi: AdministrateurPublic) {
    return this.dossiers.enregistrerSuivi(id, dto, moi);
  }

  /** DELETE /api/admin/dossiers/:id */
  @Roles('admin')
  @Delete('dossiers/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  supprimer(@Param('id', ParseIntPipe) id: number) {
    return this.dossiers.supprimer(id);
  }
}
