import { Module } from '@nestjs/common';
import { AdministrateursController } from './administrateurs.controller.js';
import { AdministrateursService } from './administrateurs.service.js';
import { ProfilController } from './profil.controller.js';

@Module({
  controllers: [AdministrateursController, ProfilController],
  providers: [AdministrateursService],
})
export class AdministrateursModule {}
