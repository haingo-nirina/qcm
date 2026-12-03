import { Module } from '@nestjs/common';
import { AuthClientController } from './auth-client.controller.js';
import { AuthClientService } from './auth-client.service.js';

/** Espace client : inscription par e-mail (code OTP), shipping mark, connexion, mot de passe oublié. */
@Module({
  controllers: [AuthClientController],
  providers: [AuthClientService],
})
export class AuthClientModule {}
