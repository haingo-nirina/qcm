import { Module } from '@nestjs/common';
import { ImagesModule } from '../images/images.module.js';
import { AdminDossiersController, EspaceClientDossiersController } from './dossiers.controller.js';
import { DossiersService } from './dossiers.service.js';

/** Suivi des dossiers : saisi par l'équipe QCM dans le back-office, consulté par le client dans son espace. */
@Module({
  imports: [ImagesModule],
  controllers: [EspaceClientDossiersController, AdminDossiersController],
  providers: [DossiersService],
})
export class DossiersModule {}
