import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useSearchParams } from 'react-router'
import AuthField from '../components/auth/AuthField'
import AuthLayout from '../components/auth/AuthLayout'
import AuthMessages from '../components/auth/AuthMessages'
import { Button } from '@fabrics/viewer/primitives'
import type { AuthErrorKey } from '../features/auth/authErrors'
import { isValidEmail, signUpProblems, type FieldProblem } from '../features/auth/authValidation'
import { safeRedirectPath } from '../features/auth/redirect'
import { useT } from '../i18n/useT'
import { useAuthStore } from '../stores/authStore'

type Mode = 'signIn' | 'signUp' | 'forgot'

const LINK_CLASS =
  'rounded-sm text-sm font-medium text-foreground underline decoration-muted-foreground underline-offset-4 transition-colors hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const SUBMIT_CLASS = 'h-10 w-full justify-center'

export default function LoginPage() {
  const t = useT()
  const status = useAuthStore((state) => state.status)
  const signIn = useAuthStore((state) => state.signIn)
  const signUp = useAuthStore((state) => state.signUp)
  const signInWithGoogle = useAuthStore((state) => state.signInWithGoogle)
  const sendPasswordReset = useAuthStore((state) => state.sendPasswordReset)

  const location = useLocation()
  const [searchParams] = useSearchParams()
  /** Page demandée avant d'arriver ici (posée par la garde de connexion). */
  const from = (location.state as { from?: unknown } | null)?.from

  const [mode, setMode] = useState<Mode>(() =>
    searchParams.get('mode') === 'inscription' ? 'signUp' : 'signIn',
  )
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [problems, setProblems] = useState<FieldProblem[]>([])
  const [error, setError] = useState<AuthErrorKey | null>(null)
  const [pending, setPending] = useState(false)
  /** Adresse à laquelle un e-mail vient d'être envoyé (inscription ou mot de passe oublié). */
  const [sentTo, setSentTo] = useState<{ email: string; kind: 'signUp' | 'reset' } | null>(null)

  // Sans Supabase : rien à faire ici. Connecté : retour à la page demandée au départ.
  if (status === 'disabled') return <Navigate to="/" replace />
  if (status === 'signedIn') return <Navigate to={safeRedirectPath(from)} replace />

  const switchMode = (next: Mode) => {
    setMode(next)
    setProblems([])
    setError(null)
    setSentTo(null)
    setPassword('')
    setConfirm('')
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (pending) return
    setError(null)

    let found: FieldProblem[]
    if (mode === 'signUp') found = signUpProblems(email, password, confirm)
    else found = isValidEmail(email) ? [] : ['emailInvalid']
    setProblems(found)
    if (found.length > 0) return

    setPending(true)
    let result: AuthErrorKey | null
    if (mode === 'signIn') result = await signIn(email, password)
    else if (mode === 'signUp') result = await signUp(email, password)
    else result = await sendPasswordReset(email)
    setPending(false)

    if (result) setError(result)
    else if (mode === 'signUp') setSentTo({ email: email.trim(), kind: 'signUp' })
    else if (mode === 'forgot') setSentTo({ email: email.trim(), kind: 'reset' })
    // Connexion réussie : l'état de connexion change et la page redirige vers l'accueil.
  }

  const handleGoogle = async () => {
    if (pending) return
    setError(null)
    setPending(true)
    const result = await signInWithGoogle()
    // Succès : le navigateur part vers Google, la page est quittée.
    if (result) {
      setPending(false)
      setError(result)
    }
  }

  const texts: Record<Mode, { title: string; intro: string; submit: string }> = {
    signIn: { title: t('auth.signInTitle'), intro: t('auth.signInIntro'), submit: t('auth.signInSubmit') },
    signUp: { title: t('auth.signUpTitle'), intro: t('auth.signUpIntro'), submit: t('auth.signUpSubmit') },
    forgot: { title: t('auth.forgotTitle'), intro: t('auth.forgotIntro'), submit: t('auth.forgotSubmit') },
  }
  const current = texts[mode]

  if (sentTo) {
    return (
      <AuthLayout title={t('auth.checkEmailTitle')}>
        <p role="status" className="text-sm leading-relaxed text-foreground">
          {sentTo.kind === 'signUp'
            ? t('auth.checkEmailSignUp', { email: sentTo.email })
            : t('auth.checkEmailReset', { email: sentTo.email })}
        </p>
        <Button type="button" variant="outline" className="mt-5" onClick={() => switchMode('signIn')}>
          {t('auth.backToSignIn')}
        </Button>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title={current.title} intro={current.intro}>
      <form onSubmit={(event) => void handleSubmit(event)} noValidate className="flex flex-col gap-5">
        <AuthField
          label={t('auth.email')}
          type="email"
          value={email}
          autoComplete="email"
          autoFocus
          invalid={problems.includes('emailInvalid')}
          onChange={setEmail}
        />
        {mode !== 'forgot' && (
          <AuthField
            label={t('auth.password')}
            type="password"
            value={password}
            autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'}
            hint={mode === 'signUp' ? t('auth.passwordHint') : undefined}
            invalid={problems.includes('passwordTooShort')}
            labelAction={
              mode === 'signIn' ? (
                <button type="button" className={LINK_CLASS} onClick={() => switchMode('forgot')}>
                  {t('auth.forgotLink')}
                </button>
              ) : undefined
            }
            onChange={setPassword}
          />
        )}
        {mode === 'signUp' && (
          <AuthField
            label={t('auth.confirmPassword')}
            type="password"
            value={confirm}
            autoComplete="new-password"
            invalid={problems.includes('passwordsDiffer')}
            onChange={setConfirm}
          />
        )}
        <AuthMessages problems={problems} error={error} />
        <Button type="submit" variant="default" disabled={pending} className={SUBMIT_CLASS}>
          {pending ? t('auth.working') : current.submit}
        </Button>
      </form>

      {mode !== 'forgot' && (
        <>
          <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground" aria-hidden="true">
            <span className="h-px flex-1 bg-border" />
            {t('auth.orDivider')}
            <span className="h-px flex-1 bg-border" />
          </div>
          <Button variant="outline" type="button" disabled={pending} className={SUBMIT_CLASS} onClick={() => void handleGoogle()}>
            {t('auth.withGoogle')}
          </Button>
        </>
      )}

      <div className="mt-8 text-sm">
        {mode === 'signIn' && (
          <button type="button" className={LINK_CLASS} onClick={() => switchMode('signUp')}>
            {t('auth.toSignUp')}
          </button>
        )}
        {mode === 'signUp' && (
          <button type="button" className={LINK_CLASS} onClick={() => switchMode('signIn')}>
            {t('auth.toSignIn')}
          </button>
        )}
        {mode === 'forgot' && (
          <button type="button" className={LINK_CLASS} onClick={() => switchMode('signIn')}>
            {t('auth.backToSignIn')}
          </button>
        )}
      </div>
    </AuthLayout>
  )
}
