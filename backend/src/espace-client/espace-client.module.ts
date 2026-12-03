import { Module } from '@nestjs/common';
import { EspaceClientController } from './espace-client.controller.js';

@Module({ controllers: [EspaceClientController] })
export class EspaceClientModule {}
