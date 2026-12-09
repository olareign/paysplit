import { Module } from '@nestjs/common';
import { OnboardingModule } from '../onboarding/onboarding.module';
import { SplitsModule } from '../splits/splits.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({ imports: [OnboardingModule, SplitsModule], controllers: [AdminController], providers: [AdminService] })
export class AdminModule {}
