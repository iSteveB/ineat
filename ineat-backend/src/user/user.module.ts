import { Module } from '@nestjs/common';
import { UserController } from './controllers/user.controller';
import { UserService } from './services/user.service';
import { EmailChangeService } from './services/email-change.service';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { BillingModule } from '../billing/billing.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    BillingModule,
  ],
  controllers: [
    UserController,
  ],
  providers: [
    UserService,
    EmailChangeService,
  ],
  exports: [
    UserService,
  ],
})
export class UserModule {}
