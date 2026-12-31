import { useState } from 'react';
import type { FormEvent, ReactElement } from 'react';
import { Mail } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { userService } from '@/services/userService';
import type { EmailChangeStatus } from '@/services/userService';
import { useAuthStore } from '@/stores/authStore';

const CODE_LENGTH = 6;
const DEFAULT_ERROR =
	'Impossible de modifier votre adresse. Réessayez dans un instant.';

type Step = 'IDLE' | 'EDITING' | 'CODE';

/** L'adresse du compte, à changer avec un code reçu à la nouvelle. */
export const EmailChangeCard = (): ReactElement => {
	const user = useAuthStore((state) => state.user);
	const [step, setStep] = useState<Step>('IDLE');
	const [newEmail, setNewEmail] = useState<string>('');
	const [code, setCode] = useState<string>('');
	const [isBusy, setIsBusy] = useState<boolean>(false);
	const [error, setError] = useState<string | null>(null);

	const goTo = (next: Step): void => {
		setStep(next);
		setCode('');
		setError(null);
	};

	const run = async (
		send: () => Promise<{ status: EmailChangeStatus; email: string }>,
	): Promise<void> => {
		setError(null);
		setIsBusy(true);
		try {
			const { status, email } = await send();
			if (status === 'UPDATED') {
				useAuthStore.setState((state) => ({
					user: state.user && { ...state.user, email },
				}));
				goTo('IDLE');
				toast.success('Adresse e-mail modifiée');
			} else {
				setNewEmail(email);
				goTo('CODE');
				toast.success('Code envoyé');
			}
		} catch (runError) {
			setError(runError instanceof Error ? runError.message : DEFAULT_ERROR);
		} finally {
			setIsBusy(false);
		}
	};

	const sendCode = (): Promise<void> =>
		run(() => userService.requestEmailChange(newEmail.trim()));

	const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
		event.preventDefault();
		if (step === 'EDITING') void sendCode();
		if (step === 'CODE') void run(() => userService.confirmEmailChange(code));
	};

	return (
		<Card className='border border-neutral-200 shadow-sm'>
			<CardHeader>
				<CardTitle className='flex items-center gap-2'>
					<Mail className='size-5 text-accent-700' />
					Adresse e-mail
				</CardTitle>
				<CardDescription>Elle vous sert aussi à vous connecter.</CardDescription>
			</CardHeader>
			<CardContent>
				{step === 'IDLE' ? (
					<div className='flex items-center justify-between gap-4'>
						<p className='min-w-0 break-words font-medium text-neutral-900'>
							{user?.email}
						</p>
						<Button
							variant='secondary'
							size='sm'
							onClick={() => {
								setNewEmail('');
								goTo('EDITING');
							}}>
							Modifier
						</Button>
					</div>
				) : (
					<form className='space-y-4' onSubmit={handleSubmit}>
						{step === 'EDITING' ? (
							<div className='space-y-2'>
								<Label htmlFor='newEmail'>Nouvelle adresse e-mail</Label>
								<Input
									id='newEmail'
									type='email'
									autoComplete='email'
									value={newEmail}
									onChange={(event) => setNewEmail(event.target.value)}
									disabled={isBusy}
									required
									aria-describedby='newEmailHint'
									className='bg-neutral-50 border-neutral-200 focus:ring-accent-600/20 focus:border-accent-700'
								/>
								<p id='newEmailHint' className='text-sm text-neutral-600'>
									Nous y enverrons un code. D’ici là, votre adresse actuelle ne
									change pas.
								</p>
							</div>
						) : (
							<div className='space-y-2'>
								<p className='text-neutral-700'>
									Saisissez le code envoyé à{' '}
									<strong className='font-medium text-neutral-900'>
										{newEmail}
									</strong>
									. Il reste valable 15 minutes.
								</p>
								<Label htmlFor='emailCode'>Code de confirmation</Label>
								<Input
									id='emailCode'
									inputMode='numeric'
									autoComplete='one-time-code'
									value={code}
									onChange={(event) =>
										setCode(
											event.target.value
												.replace(/\D/g, '')
												.slice(0, CODE_LENGTH),
										)
									}
									disabled={isBusy}
									required
									aria-describedby='emailCodeHint'
									className='bg-neutral-50 border-neutral-200 focus:ring-accent-600/20 focus:border-accent-700'
								/>
								<p id='emailCodeHint' className='text-sm text-neutral-600'>
									Rien reçu ? Regardez aussi dans vos courriers indésirables.
								</p>
							</div>
						)}
						{error !== null && (
							<p role='alert' className='text-sm text-danger-700'>
								{error}
							</p>
						)}
						<div className='flex flex-wrap gap-3'>
							{step === 'EDITING' ? (
								<>
									<Button
										type='submit'
										disabled={isBusy || newEmail.trim() === ''}>
										{isBusy ? 'Envoi…' : 'Recevoir un code'}
									</Button>
									<Button
										type='button'
										variant='ghost'
										disabled={isBusy}
										onClick={() => goTo('IDLE')}>
										Annuler
									</Button>
								</>
							) : (
								<>
									<Button
										type='submit'
										disabled={isBusy || code.length !== CODE_LENGTH}>
										Confirmer l’adresse
									</Button>
									<Button
										type='button'
										variant='secondary'
										disabled={isBusy}
										onClick={() => void sendCode()}>
										Renvoyer un code
									</Button>
									<Button
										type='button'
										variant='ghost'
										disabled={isBusy}
										onClick={() => goTo('EDITING')}>
										Changer d’adresse
									</Button>
								</>
							)}
						</div>
					</form>
				)}
			</CardContent>
		</Card>
	);
};
