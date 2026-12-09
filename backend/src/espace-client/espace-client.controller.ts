import { Controller, Get, Header, NotFoundException, StreamableFile, UseGuards } from '@nestjs/common';
import type { SessionVisiteur } from '../auth-visiteur/auth-visiteur.service.js';
import { GardeVisiteur, VisiteurConnecte } from '../auth-visiteur/garde-visiteur.js';
import { genererEtiquette } from './etiquette.js';

/** Espace client : réservé au client connecté, qui ne voit que ses propres données. */
@Controller('espace-client')
@UseGuards(GardeVisiteur)
export class EspaceClientController {
  /** GET /api/espace-client/etiquette.pdf : étiquette FR/EN du shipping mark, à envoyer au fournisseur. */
  @Get('etiquette.pdf')
  @Header('Cache-Control', 'private, no-store')
  async etiquette(@VisiteurConnecte() session: SessionVisiteur): Promise<StreamableFile> {
    const u = session.utilisateur;
    if (!u.shipping_mark) {
      throw new NotFoundException('Votre shipping mark n’a pas encore été attribué : notre équipe commerciale vous l’enverra par e-mail.');
    }
    const pdf = await genererEtiquette({
      shipping_mark: u.shipping_mark,
      prenom: u.prenom,
      nom: u.nom,
      societe: u.societe,
      telephone: u.telephone_whatsapp,
    });
    return new StreamableFile(Buffer.from(pdf), {
      type: 'application/pdf',
      disposition: `attachment; filename="etiquette-${u.shipping_mark}.pdf"`,
    });
  }
}
