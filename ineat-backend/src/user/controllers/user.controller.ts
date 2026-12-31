import {
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  Body,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiBody,
} from '@nestjs/swagger';
import { UserService } from '../services/user.service';
import { SessionAuthGuard } from '../../auth/guards/session-auth.guard';
import { PrimaryGoal } from '../../../prisma/generated/prisma/client';
import { UpdateDietaryRestrictionsDto } from '../dto/update-dietary-restrictions.dto';
import { UpdatePasswordDto } from '../dto/update-password.dto';
import {
  ConfirmEmailChangeDto,
  RequestEmailChangeDto,
} from '../dto/email-change.dto';
import {
  EmailChangeResponse,
  EmailChangeService,
} from '../services/email-change.service';
import { DeleteAccountDto } from '../dto/delete-account.dto';

interface RequestWithUser extends Request {
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
  };
}

interface UpdatePersonalInfoDto {
  firstName?: string;
  lastName?: string;
  email?: string;
  defaultServings?: number;
  primaryGoal?: PrimaryGoal | null;
  completeProfileOnboarding?: boolean;
}

@ApiTags('User')
@ApiBearerAuth()
@UseGuards(SessionAuthGuard)
@Controller('user')
export class UserController {
  constructor(
    private readonly userService: UserService,
    private readonly emailChangeService: EmailChangeService,
  ) {}

  /**
   * Récupère les informations de l'utilisateur connecté
   */
  @Get('me')
  @ApiOperation({
    summary: "Récupérer les informations de l'utilisateur connecté",
    description:
      "Retourne les informations complètes de l'utilisateur actuellement authentifié",
  })
  @ApiResponse({
    status: 200,
    description: 'Informations utilisateur récupérées avec succès',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  async getCurrentUser(@Request() req: RequestWithUser) {
    return this.userService.getUserById(req.user.id);
  }

  @Get('profile-insights')
  @ApiOperation({
    summary: 'Récupérer les indicateurs réels de la page profil',
    description:
      "Retourne les compteurs de recettes et les dépenses mensuelles de l'utilisateur sur les six derniers mois UTC",
  })
  @ApiResponse({
    status: 200,
    description: 'Indicateurs du profil récupérés avec succès',
  })
  async getProfileInsights(@Request() req: RequestWithUser) {
    return this.userService.getProfileInsights(req.user.id);
  }

  /**
   * Met à jour les informations personnelles de l'utilisateur
   */
  @Patch('profile')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Mettre à jour les informations personnelles',
    description:
      'Permet à un utilisateur de modifier son identité et ses préférences principales',
  })
  @ApiBody({
    description: 'Champs à mettre à jour (tous optionnels)',
    schema: {
      type: 'object',
      properties: {
        firstName: {
          type: 'string',
          description: "Prénom de l'utilisateur",
          example: 'Jean',
        },
        lastName: {
          type: 'string',
          description: "Nom de l'utilisateur",
          example: 'Dupont',
        },
        defaultServings: {
          type: 'integer',
          minimum: 1,
          maximum: 20,
          description: 'Nombre habituel de couverts',
          example: 4,
        },
        primaryGoal: {
          type: 'string',
          nullable: true,
          enum: ['REDUCE_WASTE', 'SAVE_MONEY', 'EAT_BETTER', 'FIND_MEAL_IDEAS'],
          description: "Objectif principal de l'utilisateur",
        },
        completeProfileOnboarding: {
          type: 'boolean',
          description: 'Marque la personnalisation initiale comme terminée',
          example: true,
        },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Profil mis à jour avec succès',
  })
  @ApiResponse({
    status: 400,
    description: 'Données invalides',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  @ApiResponse({
    status: 404,
    description: 'Utilisateur non trouvé',
  })
  async updatePersonalInfo(
    @Request() req: RequestWithUser,
    @Body() updateData: UpdatePersonalInfoDto,
  ) {
    return this.userService.updatePersonalInfo(req.user.id, updateData);
  }

  /**
   * Récupère les restrictions alimentaires de l'utilisateur
   */
  @Get('dietary-restrictions')
  @ApiOperation({
    summary: 'Récupérer les restrictions alimentaires',
    description:
      "Retourne les allergènes et régimes alimentaires de l'utilisateur",
  })
  @ApiResponse({
    status: 200,
    description: 'Restrictions alimentaires récupérées avec succès',
    schema: {
      type: 'object',
      properties: {
        success: {
          type: 'boolean',
          example: true,
        },
        data: {
          type: 'object',
          properties: {
            allergens: {
              type: 'array',
              items: { type: 'string' },
              example: ['gluten', 'lactose', 'nuts'],
            },
            diets: {
              type: 'array',
              items: { type: 'string' },
              example: ['vegetarian', 'gluten-free'],
            },
          },
        },
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  @ApiResponse({
    status: 404,
    description: 'Utilisateur non trouvé',
  })
  async getDietaryRestrictions(@Request() req: RequestWithUser) {
    return this.userService.getDietaryRestrictions(req.user.id);
  }

  /**
   * Met à jour les restrictions alimentaires de l'utilisateur
   */
  @Patch('dietary-restrictions')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Mettre à jour les restrictions alimentaires',
    description:
      'Permet à un utilisateur de modifier ses allergènes et régimes alimentaires',
  })
  @ApiBody({
    type: UpdateDietaryRestrictionsDto,
    description: 'Restrictions alimentaires à mettre à jour',
    examples: {
      example1: {
        summary: 'Exemple complet',
        value: {
          allergens: ['gluten', 'lactose', 'nuts'],
          diets: ['vegetarian', 'gluten-free'],
        },
      },
      example2: {
        summary: 'Mise à jour partielle - allergènes uniquement',
        value: {
          allergens: ['gluten', 'eggs'],
        },
      },
      example3: {
        summary: 'Mise à jour partielle - régimes uniquement',
        value: {
          diets: ['vegan'],
        },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Restrictions alimentaires mises à jour avec succès',
  })
  @ApiResponse({
    status: 400,
    description: 'Données invalides',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  @ApiResponse({
    status: 404,
    description: 'Utilisateur non trouvé',
  })
  async updateDietaryRestrictions(
    @Request() req: RequestWithUser,
    @Body() updateData: UpdateDietaryRestrictionsDto,
  ) {
    return this.userService.updateDietaryRestrictions(req.user.id, updateData);
  }

  @Post('email-change')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Demander un changement d'adresse e-mail",
    description:
      "Envoie un code à la nouvelle adresse. L'ancienne reste active jusqu'à la confirmation.",
  })
  @ApiResponse({ status: 200, description: 'Code envoyé' })
  @ApiResponse({ status: 400, description: 'Adresse invalide ou déjà utilisée' })
  @ApiResponse({ status: 429, description: 'Trop de codes demandés' })
  async requestEmailChange(
    @Request() req: RequestWithUser,
    @Body() dto: RequestEmailChangeDto,
  ): Promise<EmailChangeResponse> {
    return this.emailChangeService.request(req.user.id, dto.email);
  }

  @Post('email-change/confirm')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Confirmer le changement d'adresse e-mail avec le code reçu",
  })
  @ApiResponse({ status: 200, description: 'Adresse modifiée' })
  @ApiResponse({ status: 400, description: 'Code incorrect ou expiré' })
  async confirmEmailChange(
    @Request() req: RequestWithUser,
    @Body() dto: ConfirmEmailChangeDto,
  ): Promise<EmailChangeResponse> {
    return this.emailChangeService.confirm(req.user.id, dto.code);
  }

  @Patch('password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Mettre à jour le mot de passe',
    description:
      'Permet à un utilisateur authentifié de modifier son mot de passe local après vérification du mot de passe actuel',
  })
  @ApiBody({
    type: UpdatePasswordDto,
    description: 'Mot de passe actuel et nouveau mot de passe',
  })
  @ApiResponse({
    status: 200,
    description: 'Mot de passe mis à jour avec succès',
  })
  @ApiResponse({
    status: 400,
    description:
      'Mot de passe actuel invalide, nouveau mot de passe invalide ou compte sans mot de passe local',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  async updatePassword(
    @Request() req: RequestWithUser,
    @Body() updateData: UpdatePasswordDto,
  ) {
    return this.userService.updatePassword(req.user.id, updateData);
  }

  @Delete('me')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Supprimer le compte utilisateur',
    description:
      'Supprime définitivement le compte authentifié et les données utilisateur associées.',
  })
  @ApiResponse({
    status: 200,
    description: 'Compte supprimé avec succès',
  })
  @ApiResponse({
    status: 401,
    description: 'Non authentifié',
  })
  @ApiResponse({
    status: 404,
    description: 'Utilisateur non trouvé',
  })
  @ApiBody({ type: DeleteAccountDto })
  async deleteCurrentUser(
    @Request() req: RequestWithUser,
    @Body() dto: DeleteAccountDto,
  ) {
    return this.userService.deleteAccount(req.user.id, dto);
  }
}
