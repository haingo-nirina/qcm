import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { Roles } from '../auth-admin/decorateurs.js';
import type { SessionVisiteur } from '../auth-visiteur/auth-visiteur.service.js';
import { GardeVisiteur, VisiteurConnecte } from '../auth-visiteur/garde-visiteur.js';
import { ChangerEtapeDto, ColisDetailsDto, CreationColisDto, FiltresColisDto } from './colis.dto.js';
import { ColisService } from './colis.service.js';

/** Espace client : le client connecté ne voit que ses propres colis. */
@Controller('espace-client/colis')
@UseGuards(GardeVisiteur)
export class EspaceClientColisController {
  constructor(private readonly colis: ColisService) {}

  /** GET /api/espace-client/colis?statut=&pays_id= */
  @Get()
  lister(@VisiteurConnecte() session: SessionVisiteur, @Query() filtres: FiltresColisDto) {
    return this.colis.listerPourClient(session.utilisateur.id, filtres);
  }
}

/** Back-office : rôle admin uniquement. */
@Roles('admin')
@Controller('admin')
export class AdminColisController {
  constructor(private readonly colis: ColisService) {}

  /** GET /api/admin/colis?recherche=&statut=&pays_id= */
  @Get('colis')
  lister(@Query() filtres: FiltresColisDto) {
    return this.colis.listerAdmin(filtres);
  }

  /** GET /api/admin/clients/KOTO-QCM : le client d'un shipping mark. */
  @Get('clients/:shippingMark')
  client(@Param('shippingMark') shippingMark: string) {
    return this.colis.clientParShippingMark(shippingMark);
  }

  /** POST /api/admin/colis */
  @Post('colis')
  creer(@Body() dto: CreationColisDto) {
    return this.colis.creer(dto);
  }

  /** PUT /api/admin/colis/:id : détails (cartons, poids, photo, arrivée estimée…). */
  @Put('colis/:id')
  modifier(@Param('id', ParseIntPipe) id: number, @Body() dto: ColisDetailsDto) {
    return this.colis.modifier(id, dto);
  }

  /** POST /api/admin/colis/:id/etapes  { statut, commentaire?, notifier? } */
  @Post('colis/:id/etapes')
  @HttpCode(HttpStatus.OK)
  changerEtape(@Param('id', ParseIntPipe) id: number, @Body() dto: ChangerEtapeDto) {
    return this.colis.changerEtape(id, dto);
  }

  /** DELETE /api/admin/colis/:id */
  @Delete('colis/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  supprimer(@Param('id', ParseIntPipe) id: number) {
    return this.colis.supprimer(id);
  }
}
