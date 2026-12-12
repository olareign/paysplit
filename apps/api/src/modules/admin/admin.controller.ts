import { Body, Controller, Get, HttpCode, Inject, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { adminKycDecisionSchema, adminTestPayInSchema, listQuerySchema } from '@paysplit/contracts';
import { z } from 'zod';
import { ZodPipe } from '../../common/zod.pipe';
import { ENV, Env } from '../../config/env';
import type { User } from '../../entities';
import { ClientIp, CurrentUser, Roles } from '../auth/decorators';
import { AdminService } from './admin.service';

const id = new ParseUUIDPipe({ version: '4' });
const usersQuery = listQuerySchema.extend({ kycStatus: z.string().max(30).optional() });
const statusQuery = listQuerySchema.extend({ status: z.string().max(30).optional() });

@ApiTags('admin')
@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly svc: AdminService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Get('stats') stats(@CurrentUser() a: User) {
    return this.svc.stats(a);
  }
  @Get('users') users(@CurrentUser() a: User, @Query(new ZodPipe(usersQuery)) q: z.infer<typeof usersQuery>) {
    return this.svc.users(a, q);
  }
  @Get('users/:id') user(@CurrentUser() a: User, @Param('id', id) uid: string) {
    return this.svc.user(a, uid);
  }
  @HttpCode(200) @Post('users/:id/kyc')
  kyc(@CurrentUser() a: User, @Param('id', id) uid: string, @Body(new ZodPipe(adminKycDecisionSchema)) b: z.infer<typeof adminKycDecisionSchema>, @ClientIp() ip: string | null) {
    return this.svc.decideKyc(a, uid, b.decision, b.reason, ip);
  }
  @HttpCode(200) @Post('users/:id/disable') disable(@CurrentUser() a: User, @Param('id', id) uid: string, @ClientIp() ip: string | null) {
    return this.svc.setDisabled(a, uid, true, ip);
  }
  @HttpCode(200) @Post('users/:id/enable') enable(@CurrentUser() a: User, @Param('id', id) uid: string, @ClientIp() ip: string | null) {
    return this.svc.setDisabled(a, uid, false, ip);
  }
  @Get('salary-payments') payments(@CurrentUser() a: User, @Query(new ZodPipe(listQuerySchema)) q: z.infer<typeof listQuerySchema>) {
    return this.svc.salaryPayments(a, q);
  }
  @Get('runs') runs(@CurrentUser() a: User, @Query(new ZodPipe(statusQuery)) q: z.infer<typeof statusQuery>) {
    return this.svc.runs(a, q);
  }
  @Get('transfers') transfers(@CurrentUser() a: User, @Query(new ZodPipe(statusQuery)) q: z.infer<typeof statusQuery>) {
    return this.svc.transfers(a, q);
  }
  @HttpCode(200) @Post('test-pay-in')
  payIn(@CurrentUser() a: User, @Body(new ZodPipe(adminTestPayInSchema)) b: z.infer<typeof adminTestPayInSchema>, @ClientIp() ip: string | null) {
    return this.svc.testPayIn(a, b, this.env.APP_ENV, ip, Boolean(this.env.PAYSTACK_SECRET_KEY?.startsWith('sk_live_')));
  }
}
