import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { EcController } from './ec.controller.js';

@Module({ imports: [AuthModule], controllers: [EcController] })
export class EcModule {}
