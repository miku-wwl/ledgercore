import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { zodResolver } from '@hookform/resolvers/zod'
import { Landmark } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { ApiError, register, signIn, type Customer } from '@/api/client'
import { PasswordInput } from '@/components/password-input'
import { ThemeSwitch } from '@/components/theme-switch'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { AuthLayout } from './auth-layout'

const fields = z.object({
  email: z.email('Enter a valid email address.').max(254),
  password: z.string().min(1, 'Enter your password.').max(128),
  displayName: z.string().trim().max(100),
})
type Credentials = z.infer<typeof fields>

export function AuthPage({
  onAuthenticated,
}: {
  onAuthenticated: (customer: Customer) => void
}) {
  const [registering, setRegistering] = useState(false)
  const schema = registering
    ? fields.extend({
        displayName: fields.shape.displayName.min(1, 'Enter your name.'),
        password: fields.shape.password.min(12, 'Use at least 12 characters.'),
      })
    : fields
  const form = useForm<Credentials>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '', displayName: '' },
  })
  const auth = useMutation({
    mutationFn: ({ email, password, displayName }: Credentials) =>
      registering
        ? register({ email, password, displayName })
        : signIn({ email, password }),
    onSuccess: onAuthenticated,
  })

  function toggleMode() {
    form.reset({
      email: form.getValues('email'),
      password: '',
      displayName: '',
    })
    auth.reset()
    setRegistering((current) => !current)
  }

  return (
    <AuthLayout>
      <div className='absolute end-4 top-4'>
        <ThemeSwitch />
      </div>
      <div className='flex items-center justify-center gap-2 text-lg font-medium'>
        <Landmark className='size-5' /> LedgerCore
      </div>
      <Card className='gap-4'>
        <CardHeader>
          <CardTitle className='text-lg'>
            <h1>
              {registering ? 'Create your account' : 'Sign in to continue'}
            </h1>
          </CardTitle>
          <CardDescription>
            {registering
              ? 'Create a customer profile for the simulation.'
              : 'Access your simulated NZD accounts and organization workspaces.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form
              className='grid gap-4'
              noValidate
              onSubmit={form.handleSubmit((input) => auth.mutate(input))}
            >
              {registering && (
                <FormField
                  control={form.control}
                  name='displayName'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Your name</FormLabel>
                      <FormControl>
                        <Input autoComplete='name' {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              <FormField
                control={form.control}
                name='email'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input type='email' autoComplete='email' {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='password'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Password</FormLabel>
                    <FormControl>
                      <PasswordInput
                        autoComplete={
                          registering ? 'new-password' : 'current-password'
                        }
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {auth.isError && (
                <Alert variant='destructive' role='alert'>
                  <AlertTitle>Authentication failed</AlertTitle>
                  <AlertDescription>
                    {auth.error instanceof ApiError
                      ? auth.error.message
                      : 'LedgerCore could not be reached.'}
                  </AlertDescription>
                </Alert>
              )}
              <Button disabled={auth.isPending} type='submit'>
                {auth.isPending
                  ? 'Working…'
                  : registering
                    ? 'Create account'
                    : 'Sign in'}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
      <div className='text-center text-sm'>
        <Button variant='link' onClick={toggleMode} disabled={auth.isPending}>
          {registering ? 'Back to sign in' : 'Create an account'}
        </Button>
        <p className='text-xs text-muted-foreground'>
          NZD simulation. Balances and payments are for practice.
        </p>
      </div>
    </AuthLayout>
  )
}
