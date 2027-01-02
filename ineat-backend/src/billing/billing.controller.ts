import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Public } from '../auth/decorators/public.decorator';
import { SessionAuthGuard } from '../auth/guards/session-auth.guard';
import { BillingService } from './billing.service';
import { StoreBillingService } from './store-billing.service';
import {
  CheckoutSessionResponseDto,
  CreateCheckoutSessionDto,
  PortalSessionResponseDto,
  TrialStartResponseDto,
} from './dto/create-checkout-session.dto';

interface AuthenticatedBillingRequest extends Request {
  user: {
    id: string;
    email: string;
    firstName?: string | null;
    lastName?: string | null;
  };
}

interface StripeWebhookRequest extends Request {
  rawBody?: Buffer;
}

@ApiTags('Billing')
@ApiBearerAuth()
@UseGuards(SessionAuthGuard)
@Controller('billing')
export class BillingController {
  constructor(
    private readonly billingService: BillingService,
    private readonly storeBillingService: StoreBillingService,
  ) {}

  @Post('checkout')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Créer une session Stripe Checkout Premium',
    description:
      'Crée une session Checkout pour un achat Premium explicite. Le trial gratuit InEat ne passe pas par Stripe.',
  })
  @ApiBody({ type: CreateCheckoutSessionDto })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Session Checkout créée',
    type: CheckoutSessionResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Intervalle invalide',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentification requise',
  })
  async createCheckoutSession(
    @Req() req: AuthenticatedBillingRequest,
    @Body() dto: CreateCheckoutSessionDto,
  ): Promise<CheckoutSessionResponseDto> {
    const session = await this.billingService.createCheckoutSession(
      req.user,
      dto.interval,
    );

    return {
      success: true,
      data: session,
    };
  }

  @Post('portal')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Créer une session Stripe Customer Portal',
    description:
      "Ouvre le portail Stripe pour gérer l'abonnement, les factures, le moyen de paiement et l'annulation.",
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Session Portal créée',
    type: PortalSessionResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: "Aucun customer Stripe associé à l'utilisateur",
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentification requise',
  })
  async createPortalSession(
    @Req() req: AuthenticatedBillingRequest,
  ): Promise<PortalSessionResponseDto> {
    const session = await this.billingService.createPortalSession(req.user);

    return {
      success: true,
      data: session,
    };
  }

  @Post('trial/start')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Activer le trial Premium gratuit',
    description:
      "Active un essai Premium de 3 jours sans Stripe et sans moyen de paiement. L'essai ne peut être utilisé qu'une seule fois.",
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Trial Premium activé',
    type: TrialStartResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Trial indisponible ou déjà utilisé',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentification requise',
  })
  async startTrial(
    @Req() req: AuthenticatedBillingRequest,
  ): Promise<TrialStartResponseDto> {
    const trial = await this.billingService.startTrial(req.user);

    return {
      success: true,
      data: trial,
    };
  }

  @Post('store/sync')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Relire l'abonnement App Store ou Google Play",
    description:
      "Appelé par l'app mobile après un achat ou une restauration. Le statut vient de RevenueCat, jamais de l'app.",
  })
  async syncStoreSubscription(
    @Req() req: AuthenticatedBillingRequest,
  ): Promise<{ success: true; data: { isActive: boolean } }> {
    return {
      success: true,
      data: await this.storeBillingService.syncUser(req.user.id),
    };
  }

  @Public()
  @Post('store/webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Recevoir une notification RevenueCat',
    description:
      "Protégée par l'en-tête Authorization choisi dans RevenueCat. Elle déclenche une relecture de l'abonnement.",
  })
  async handleStoreWebhook(
    @Body() body: unknown,
    @Headers('authorization') authorization?: string,
  ): Promise<{ received: true }> {
    return this.storeBillingService.handleWebhook(authorization, body);
  }

  @Public()
  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Recevoir un webhook Stripe signé',
    description:
      "Synchronise le statut Premium depuis les événements Stripe. Cette route utilise la signature Stripe et n'active jamais un statut depuis le frontend.",
  })
  async handleWebhook(
    @Req() req: StripeWebhookRequest,
    @Headers('stripe-signature') signature?: string,
  ) {
    return this.billingService.handleWebhook(signature, req.rawBody);
  }
}
