import { Module } from '@nestjs/common';
import { AuthClientController } from './auth-client.controller.js';
import { AuthClientService } from './auth-client.service.js';

/** Espace client : création du mot de passe (invitation du commercial), connexion, mot de passe oublié. */
@Module({
  controllers: [AuthClientController],
  providers: [AuthClientService],
})
export class AuthClientModule {}
