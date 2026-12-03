import { Module } from '@nestjs/common';
import { ImagesModule } from '../images/images.module.js';
import { AdminColisController, EspaceClientColisController } from './colis.controller.js';
import { ColisService } from './colis.service.js';

/** Suivi des colis : saisie par QCM dans le back-office, consultation par le client dans son espace. */
@Module({
  imports: [ImagesModule],
  controllers: [EspaceClientColisController, AdminColisController],
  providers: [ColisService],
})
export class ColisModule {}
