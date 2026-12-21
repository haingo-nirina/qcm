import { Body, Controller, HttpCode, HttpStatus, Patch, Post, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { AdministrateurPublic } from '../auth-admin/auth-admin.service.js';
import { AdminConnecte, Roles, TOUS_LES_ROLES } from '../auth-admin/decorateurs.js';
import type { RequeteAdmin } from '../auth-admin/decorateurs.js';
import { AdministrateursService } from './administrateurs.service.js';
import { ChangerMotDePasseDto, ModifierProfilDto } from './dto/administrateur.dto.js';

/** « Mon profil » : chaque membre de l'équipe, quel que soit son rôle, gère son propre compte. */
@Roles(...TOUS_LES_ROLES)
@Controller('admin/profil')
export class ProfilController {
  constructor(private readonly service: AdministrateursService) {}

  /** PATCH /api/admin/profil  { nom } */
  @Patch()
  modifier(@AdminConnecte() moi: AdministrateurPublic, @Body() dto: ModifierProfilDto) {
    return this.service.modifierProfil(moi, dto);
  }

  /** POST /api/admin/profil/mot-de-passe  { mot_de_passe_actuel, nouveau_mot_de_passe } (5 essais par minute) */
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('mot-de-passe')
  @HttpCode(HttpStatus.NO_CONTENT)
  async changerMotDePasse(
    @AdminConnecte() moi: AdministrateurPublic,
    @Req() req: RequeteAdmin,
    @Body() dto: ChangerMotDePasseDto,
  ) {
    await this.service.changerMotDePasse(moi, req.sessionAdmin!.id, dto);
  }
}
