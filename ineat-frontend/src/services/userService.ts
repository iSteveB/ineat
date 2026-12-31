import { apiClient } from '@/lib/api-client';
import { PrimaryGoal } from '@/schemas';

// Types pour les requêtes
interface UpdatePersonalInfoRequest {
	firstName?: string;
	lastName?: string;
	defaultServings?: number;
	primaryGoal?: PrimaryGoal | null;
	completeProfileOnboarding?: boolean;
}

interface UpdateDietaryRestrictionsRequest {
	allergens?: string[];
	diets?: string[];
}

interface UpdatePasswordRequest {
	currentPassword: string;
	newPassword: string;
}

// Types pour les réponses
interface UserResponse {
	id: string;
	firstName: string;
	lastName: string;
	email: string;
	defaultServings: number;
	primaryGoal: PrimaryGoal | null;
	profileOnboardingCompletedAt: string | null;
	avatarUrl?: string;
	createdAt: string;
	updatedAt: string;
}

interface DietaryPreferences {
	allergens: string[];
	diets: string[];
}

interface DietaryRestrictionsResponse {
	success: boolean;
	data: DietaryPreferences;
	message?: string;
}

interface ApiResponse<T> {
	data: T;
	message?: string;
}

interface ApiMessageResponse {
	success: boolean;
	message?: string;
}

/** `UPDATED` : l'adresse est changée. `CODE_SENT` : il reste un code à saisir. */
export type EmailChangeStatus = 'CODE_SENT' | 'UPDATED';

interface EmailChangeResult {
	status: EmailChangeStatus;
	email: string;
}

export interface ProfileInsights {
	recipes: {
		saved: number;
		completed: number;
	};
	spendingTrend: Array<{
		month: string;
		total: number;
	}>;
}

export const userService = {
	getProfileInsights: async (): Promise<ProfileInsights> => {
		const response = await apiClient.get<ApiResponse<ProfileInsights>>(
			'/user/profile-insights',
		);
		return response.data;
	},

	/**
	 * Met à jour les informations personnelles de l'utilisateur
	 */
	updatePersonalInfo: async (
		data: UpdatePersonalInfoRequest,
	): Promise<UserResponse> => {
		const response = await apiClient.patch<ApiResponse<UserResponse>>(
			'/user/profile',
			data,
		);
		return response.data;
	},

	/**
	 * Envoie un code à la nouvelle adresse e-mail
	 */
	requestEmailChange: async (email: string): Promise<EmailChangeResult> => {
		const response = await apiClient.post<ApiResponse<EmailChangeResult>>(
			'/user/email-change',
			{ email },
		);
		return response.data;
	},

	/**
	 * Confirme la nouvelle adresse e-mail avec le code reçu
	 */
	confirmEmailChange: async (code: string): Promise<EmailChangeResult> => {
		const response = await apiClient.post<ApiResponse<EmailChangeResult>>(
			'/user/email-change/confirm',
			{ code },
		);
		return response.data;
	},

	/**
	 * Récupère les restrictions alimentaires de l'utilisateur
	 */
	getDietaryRestrictions: async (): Promise<DietaryPreferences> => {
		const response = await apiClient.get<DietaryRestrictionsResponse>(
			'/user/dietary-restrictions',
		);
		return response.data;
	},

	/**
	 * Met à jour les restrictions alimentaires de l'utilisateur
	 */
	updateDietaryRestrictions: async (
		data: UpdateDietaryRestrictionsRequest,
	): Promise<DietaryPreferences> => {
		const response = await apiClient.patch<DietaryRestrictionsResponse>(
			'/user/dietary-restrictions',
			data,
		);
		return response.data;
	},

	/**
	 * Met à jour le mot de passe local de l'utilisateur
	 */
	updatePassword: async (
		data: UpdatePasswordRequest,
	): Promise<ApiMessageResponse> => {
		return apiClient.patch<ApiMessageResponse>('/user/password', data);
	},

	/**
	 * Supprime définitivement le compte de l'utilisateur connecté
	 */
	deleteAccount: async (confirmation: string): Promise<ApiMessageResponse> => {
		return apiClient.delete<ApiMessageResponse>('/user/me', {
			body: JSON.stringify({ confirmation }),
		});
	},
};
