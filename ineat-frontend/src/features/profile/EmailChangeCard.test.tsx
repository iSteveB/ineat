import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { userService } from '@/services/userService';
import { useAuthStore } from '@/stores/authStore';
import type { User } from '@/schemas';
import { EmailChangeCard } from './EmailChangeCard';

vi.mock('@/services/userService', () => ({
	userService: { requestEmailChange: vi.fn(), confirmEmailChange: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe('EmailChangeCard', () => {
	const user = userEvent.setup();

	beforeEach(() => {
		vi.clearAllMocks();
		useAuthStore.setState({ user: { email: 'ancienne@exemple.fr' } as User });
	});

	it('ne change l’adresse affichée qu’après le bon code', async () => {
		vi.mocked(userService.requestEmailChange).mockResolvedValue({
			status: 'CODE_SENT',
			email: 'nouvelle@exemple.fr',
		});
		vi.mocked(userService.confirmEmailChange)
			.mockRejectedValueOnce(new Error('Ce code est incorrect.'))
			.mockResolvedValueOnce({
				status: 'UPDATED',
				email: 'nouvelle@exemple.fr',
			});
		render(<EmailChangeCard />);

		await user.click(screen.getByRole('button', { name: 'Modifier' }));
		await user.type(
			screen.getByLabelText('Nouvelle adresse e-mail'),
			'nouvelle@exemple.fr',
		);
		await user.click(screen.getByRole('button', { name: 'Recevoir un code' }));
		await user.type(
			await screen.findByLabelText('Code de confirmation'),
			'123 456',
		);
		const confirm = screen.getByRole('button', { name: 'Confirmer l’adresse' });
		await user.click(confirm);

		expect(await screen.findByRole('alert')).toHaveTextContent('incorrect');
		expect(useAuthStore.getState().user?.email).toBe('ancienne@exemple.fr');

		await user.click(confirm);
		expect(await screen.findByText('nouvelle@exemple.fr')).toBeInTheDocument();
		expect(userService.confirmEmailChange).toHaveBeenLastCalledWith('123456');
		expect(useAuthStore.getState().user?.email).toBe('nouvelle@exemple.fr');
	});
});
