import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, Plus, Users, X } from 'lucide-react'
import {
  addOrganizationMember,
  createOrganization,
  createOrganizationAccount,
  getOrganizationAccounts,
  getOrganizationMembers,
  getOrganizations,
  revokeOrganizationMemberRole,
  setOrganizationMembership,
  type OrganizationRole,
} from '@/api/client'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

import { useCustomer } from '@/features/auth/customer'
import { ConfirmDialog } from '@/components/confirm-dialog'

const idPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
type MembershipAction = {
  organizationId: string
  memberCustomerId: string
  action: 'suspend' | 'reactivate'
  email?: string
}

const roleOptions: { value: OrganizationRole; label: string }[] = [
  { value: 'ORG_ADMIN', label: 'Organization admin' },
  { value: 'PAYROLL_MAKER', label: 'Payroll maker' },
  { value: 'PAYROLL_APPROVER', label: 'Payroll approver' },
  { value: 'PAYMENT_MAKER', label: 'Payment maker' },
  { value: 'PAYMENT_APPROVER', label: 'Payment approver' },
  { value: 'FINANCE_VIEWER', label: 'Finance viewer' },
  { value: 'OPERATIONS', label: 'Operations' },
]

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}

export function OrganizationPage() {
  const queryClient = useQueryClient()
  const { id: customerId } = useCustomer()
  const [membershipAction, setMembershipAction] =
    useState<MembershipAction | null>(null)
  const [restoreId, setRestoreId] = useState('')
  const [membershipMessage, setMembershipMessage] = useState('')
  const organizationsQuery = useQuery({
    queryKey: ['organizations'],
    queryFn: getOrganizations,
  })
  const organizations = organizationsQuery.data ?? []
  const [selectedId, setSelectedId] = useState('')
  const [organizationName, setOrganizationName] = useState('')
  const [accountName, setAccountName] = useState('')
  const [memberEmail, setMemberEmail] = useState('')
  const [memberRole, setMemberRole] =
    useState<OrganizationRole>('PAYROLL_MAKER')
  const organization =
    organizations.find((item) => item.id === selectedId) ?? organizations[0]
  const organizationId = organization?.id
  const roles = organization?.roles ?? []
  const isAdmin = roles.includes('ORG_ADMIN')

  const accountsQuery = useQuery({
    queryKey: ['organizations', organizationId, 'accounts'],
    queryFn: () => getOrganizationAccounts(organizationId as string),
    enabled: Boolean(organizationId),
  })
  const membersQuery = useQuery({
    queryKey: ['organizations', organizationId, 'members'],
    queryFn: () => getOrganizationMembers(organizationId as string),
    enabled: Boolean(organizationId && isAdmin),
  })

  const createOrganizationMutation = useMutation({
    mutationFn: createOrganization,
    onSuccess: async (created) => {
      setOrganizationName('')
      setSelectedId(created.id)
      await queryClient.invalidateQueries({ queryKey: ['organizations'] })
    },
  })
  const createAccountMutation = useMutation({
    mutationFn: (name: string) =>
      createOrganizationAccount(organizationId as string, name),
    onSuccess: async () => {
      setAccountName('')
      await queryClient.invalidateQueries({
        queryKey: ['organizations', organizationId, 'accounts'],
      })
      await queryClient.invalidateQueries({ queryKey: ['transfer-accounts'] })
    },
  })
  const addMemberMutation = useMutation({
    mutationFn: (input: { email: string; roles: OrganizationRole[] }) =>
      addOrganizationMember(organizationId as string, input),
    onSuccess: async () => {
      setMemberEmail('')
      await queryClient.invalidateQueries({
        queryKey: ['organizations', organizationId, 'members'],
      })
      await queryClient.invalidateQueries({ queryKey: ['organizations'] })
    },
  })
  const revokeRoleMutation = useMutation({
    mutationFn: ({
      customerId,
      role,
    }: {
      customerId: string
      role: OrganizationRole
    }) =>
      revokeOrganizationMemberRole(organizationId as string, customerId, role),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['organizations', organizationId, 'members'],
        }),
        queryClient.invalidateQueries({ queryKey: ['organizations'] }),
      ])
    },
  })

  const membership = useMutation({
    mutationFn: ({
      organizationId,
      memberCustomerId,
      action,
    }: MembershipAction) =>
      setOrganizationMembership(organizationId, memberCustomerId, action),
    onSuccess: async (_, action) => {
      setMembershipAction(null)
      setRestoreId(action.action === 'suspend' ? action.memberCustomerId : '')
      setMembershipMessage(
        action.action === 'suspend'
          ? 'Membership suspended.'
          : 'Membership reactivated.'
      )
      await queryClient.invalidateQueries({
        queryKey: ['organizations', action.organizationId, 'members'],
      })
    },
  })

  function submitOrganization(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (organizationName.trim())
      createOrganizationMutation.mutate(organizationName.trim())
  }

  function submitAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (organizationId && accountName.trim())
      createAccountMutation.mutate(accountName.trim())
  }

  function submitMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (organizationId && memberEmail.trim()) {
      addMemberMutation.mutate({
        email: memberEmail.trim(),
        roles: [memberRole],
      })
    }
  }

  return (
    <div className='grid min-w-0 grid-cols-1 gap-5'>
      <div className='space-y-1 [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:tracking-tight'>
        <p className='text-xs font-medium text-muted-foreground'>
          Enterprise banking
        </p>
        <h1>Organizations</h1>
        <p className='text-sm text-muted-foreground'>
          Manage corporate membership and view organization-owned accounts.
        </p>
      </div>

      {organizationsQuery.isError && (
        <Alert variant='destructive' role='alert'>
          <AlertTitle>Organizations could not load</AlertTitle>
          <AlertDescription>
            {errorMessage(organizationsQuery.error, 'Refresh and try again.')}
          </AlertDescription>
        </Alert>
      )}

      <Card className='min-w-0'>
        <CardHeader>
          <CardTitle>Set up an organization</CardTitle>
          <CardDescription>
            Your account becomes the organization administrator.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className='grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]'
            onSubmit={submitOrganization}
          >
            <div className='grid grid-cols-1 gap-2'>
              <Label htmlFor='organization-name'>Organization name</Label>
              <Input
                id='organization-name'
                maxLength={120}
                value={organizationName}
                onChange={(event) => setOrganizationName(event.target.value)}
                placeholder='Friday Payroll Ltd'
              />
            </div>
            <Button
              className='self-end'
              type='submit'
              disabled={
                !organizationName.trim() || createOrganizationMutation.isPending
              }
            >
              <Plus size={16} /> Create organization
            </Button>
          </form>
          {createOrganizationMutation.isError && (
            <p className='mt-3 text-sm text-destructive' role='alert'>
              {errorMessage(
                createOrganizationMutation.error,
                'Organization could not be created.'
              )}
            </p>
          )}
        </CardContent>
      </Card>

      {organizations.length === 0 && !organizationsQuery.isLoading ? (
        <Card className='text-center [&_h3]:font-semibold [&_p]:mt-1 [&_p]:text-sm [&_p]:text-muted-foreground'>
          <CardContent>
            <Building2 size={24} />
            <h3>No organization memberships yet</h3>
            <p>
              Create an organization or ask its administrator to add your
              customer account.
            </p>
          </CardContent>
        </Card>
      ) : organization ? (
        <>
          <Card className='min-w-0'>
            <CardHeader>
              <CardDescription>Your organization access</CardDescription>
              <CardTitle>{organization.displayName}</CardTitle>
            </CardHeader>
            <CardContent className='grid grid-cols-1 gap-5'>
              {organizations.length > 1 && (
                <div className='grid max-w-md grid-cols-1 gap-2'>
                  <Label htmlFor='organization-choice'>
                    Choose organization
                  </Label>
                  <select
                    className='min-h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-xs focus-visible:ring-2 focus-visible:ring-ring'
                    id='organization-choice'
                    value={organization.id}
                    onChange={(event) => {
                      setSelectedId(event.target.value)
                      setRestoreId('')
                      setMembershipMessage('')
                    }}
                  >
                    {organizations.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.displayName}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div
                className='flex flex-wrap items-center gap-2'
                aria-label='Your organization roles'
              >
                <span className='text-sm font-medium'>Your roles</span>
                {roles.map((role) => (
                  <Badge key={role} variant='secondary'>
                    {role.replaceAll('_', ' ')}
                  </Badge>
                ))}
              </div>
              {roles.includes('PAYROLL_MAKER') && (
                <p className='text-sm text-muted-foreground'>
                  Payroll Maker access allows you to prepare payroll batches.
                  Independent approval is required before execution.
                </p>
              )}
              {(roles.includes('PAYMENT_MAKER') ||
                roles.includes('PAYMENT_APPROVER')) && (
                <p className='text-sm text-muted-foreground'>
                  Corporate payment creation and approval are available in
                  Payments. Maker and checker roles must be held by different
                  members.
                </p>
              )}
              {roles.includes('FINANCE_VIEWER') &&
                !roles.includes('PAYROLL_MAKER') &&
                !isAdmin && (
                  <p className='text-sm text-muted-foreground'>
                    Finance Viewer access is read-only. Debit and approval
                    actions are not available.
                  </p>
                )}
            </CardContent>
          </Card>

          <section className='grid grid-cols-1 gap-4'>
            <div className='flex items-end justify-between gap-3'>
              <div>
                <p className='text-xs font-medium text-muted-foreground'>
                  Organization accounts
                </p>
                <h2 className='text-xl font-semibold'>Balances</h2>
              </div>
              <Badge variant='secondary'>NZD simulation</Badge>
            </div>
            {accountsQuery.isError && (
              <Alert variant='destructive' role='alert'>
                <AlertTitle>Accounts could not load</AlertTitle>
                <AlertDescription>
                  {errorMessage(accountsQuery.error, 'Refresh and try again.')}
                </AlertDescription>
              </Alert>
            )}
            <div className='grid grid-cols-1 gap-3 md:grid-cols-2'>
              {(accountsQuery.data ?? []).map((account) => (
                <Card key={account.id}>
                  <CardContent className='flex items-start justify-between gap-4 p-5'>
                    <div>
                      <p className='font-semibold'>{account.displayName}</p>
                      <p className='text-sm text-muted-foreground'>
                        {account.status}
                      </p>
                    </div>
                    <strong className='text-lg'>
                      {'NZ$' + account.balance}
                    </strong>
                  </CardContent>
                </Card>
              ))}
              {!accountsQuery.isLoading &&
                (accountsQuery.data?.length ?? 0) === 0 && (
                  <Card className='min-w-0'>
                    <CardContent className='p-5 text-sm text-muted-foreground'>
                      No corporate accounts are open yet.
                    </CardContent>
                  </Card>
                )}
            </div>
          </section>

          {isAdmin && (
            <div className='grid grid-cols-1 gap-4 lg:grid-cols-2'>
              <Card className='min-w-0'>
                <CardHeader>
                  <CardTitle>Create corporate account</CardTitle>
                  <CardDescription>
                    Opening funds are posted through the simulation reserve.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form
                    className='grid grid-cols-1 gap-3'
                    onSubmit={submitAccount}
                  >
                    <div className='grid grid-cols-1 gap-2'>
                      <Label htmlFor='corporate-account-name'>
                        Account name
                      </Label>
                      <Input
                        id='corporate-account-name'
                        maxLength={80}
                        value={accountName}
                        onChange={(event) => setAccountName(event.target.value)}
                        placeholder='Payroll account'
                      />
                    </div>
                    <Button
                      type='submit'
                      disabled={
                        !accountName.trim() || createAccountMutation.isPending
                      }
                    >
                      <Plus size={16} /> Open corporate account
                    </Button>
                  </form>
                  {createAccountMutation.isError && (
                    <p className='mt-3 text-sm text-destructive' role='alert'>
                      {errorMessage(
                        createAccountMutation.error,
                        'Corporate account could not be created.'
                      )}
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card className='min-w-0'>
                <CardHeader>
                  <CardTitle>
                    <Users size={18} className='mr-2 inline' />
                    Manage members
                  </CardTitle>
                  <CardDescription>
                    Grant the minimum role needed for each job.
                  </CardDescription>
                </CardHeader>
                <CardContent className='grid grid-cols-1 gap-4'>
                  <form
                    className='grid grid-cols-1 gap-3'
                    onSubmit={submitMember}
                  >
                    <div className='grid grid-cols-1 gap-2'>
                      <Label htmlFor='member-email'>
                        Existing customer email
                      </Label>
                      <Input
                        id='member-email'
                        type='email'
                        value={memberEmail}
                        onChange={(event) => setMemberEmail(event.target.value)}
                        placeholder='teammate@example.test'
                      />
                    </div>
                    <div className='grid grid-cols-1 gap-2'>
                      <Label htmlFor='member-role'>Organization role</Label>
                      <select
                        className='min-h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-xs focus-visible:ring-2 focus-visible:ring-ring'
                        id='member-role'
                        value={memberRole}
                        onChange={(event) =>
                          setMemberRole(event.target.value as OrganizationRole)
                        }
                      >
                        {roleOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <Button
                      type='submit'
                      disabled={
                        !memberEmail.trim() || addMemberMutation.isPending
                      }
                    >
                      <Plus size={16} /> Add member
                    </Button>
                  </form>
                  {addMemberMutation.isError && (
                    <p className='text-sm text-destructive' role='alert'>
                      {errorMessage(
                        addMemberMutation.error,
                        'Member could not be added.'
                      )}
                    </p>
                  )}
                  {revokeRoleMutation.isError && (
                    <p className='text-sm text-destructive' role='alert'>
                      {errorMessage(
                        revokeRoleMutation.error,
                        'Organization role could not be revoked.'
                      )}
                    </p>
                  )}
                  {membersQuery.isError && (
                    <p role='alert' className='text-sm text-destructive'>
                      {errorMessage(
                        membersQuery.error,
                        'Members could not load.'
                      )}
                    </p>
                  )}
                  {membershipMessage && (
                    <p role='status' className='text-sm'>
                      {membershipMessage}
                    </p>
                  )}
                  <div
                    className='grid grid-cols-1 gap-3'
                    aria-label='Organization members'
                  >
                    {(membersQuery.data ?? []).map((member) => (
                      <div
                        key={member.customerId}
                        className='flex flex-wrap items-center justify-between gap-2 border-t pt-3'
                      >
                        <div>
                          <p className='flex items-center gap-2 font-medium'>
                            {member.displayName}
                            <Badge variant='secondary'>Active</Badge>
                          </p>
                          <p className='text-xs text-muted-foreground'>
                            {member.email}
                          </p>
                          {member.customerId && (
                            <code className='text-xs break-all text-muted-foreground'>
                              {member.customerId}
                            </code>
                          )}
                          {organizationId &&
                            member.customerId &&
                            member.customerId !== customerId && (
                              <Button
                                type='button'
                                size='sm'
                                variant='ghost'
                                onClick={() => {
                                  membership.reset()
                                  setMembershipAction({
                                    organizationId,
                                    memberCustomerId: member.customerId,
                                    action: 'suspend',
                                    email: member.email,
                                  })
                                }}
                                aria-label={'Suspend ' + member.email}
                              >
                                Suspend
                              </Button>
                            )}
                        </div>
                        <div className='flex flex-wrap gap-2'>
                          {member.roles.map((role) => (
                            <span
                              key={role}
                              className='inline-flex items-center gap-1'
                            >
                              <Badge variant='outline'>
                                {role.replaceAll('_', ' ')}
                              </Badge>
                              {isAdmin && member.customerId && (
                                <Button
                                  type='button'
                                  variant='ghost'
                                  size='icon'
                                  className='size-6'
                                  aria-label={`Revoke ${role.replaceAll('_', ' ')} from ${member.email}`}
                                  title={`Revoke ${role.replaceAll('_', ' ')} from ${member.email}`}
                                  disabled={revokeRoleMutation.isPending}
                                  onClick={() =>
                                    revokeRoleMutation.mutate({
                                      customerId: member.customerId as string,
                                      role,
                                    })
                                  }
                                >
                                  <X size={13} aria-hidden='true' />
                                </Button>
                              )}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                  {organizationId && (
                    <form
                      className='grid grid-cols-1 gap-2 border-t pt-3'
                      onSubmit={(event) => {
                        event.preventDefault()
                        if (
                          !idPattern.test(restoreId.trim()) ||
                          restoreId.trim() === customerId
                        )
                          return
                        membership.reset()
                        setMembershipAction({
                          organizationId,
                          memberCustomerId: restoreId.trim(),
                          action: 'reactivate',
                        })
                      }}
                    >
                      <Label htmlFor='restore-member'>
                        Suspended member ID
                      </Label>
                      <Input
                        id='restore-member'
                        value={restoreId}
                        onChange={(event) => setRestoreId(event.target.value)}
                        maxLength={36}
                      />
                      <Button
                        type='submit'
                        variant='outline'
                        disabled={
                          !idPattern.test(restoreId.trim()) ||
                          membership.isPending
                        }
                      >
                        Reactivate member
                      </Button>
                    </form>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </>
      ) : null}
      <ConfirmDialog
        open={Boolean(membershipAction)}
        onOpenChange={(open) => {
          if (!open && !membership.isPending) setMembershipAction(null)
        }}
        title={
          membershipAction?.action === 'suspend'
            ? 'Suspend this member?'
            : 'Reactivate this member?'
        }
        desc={
          membershipAction?.action === 'suspend'
            ? (membershipAction.email ?? 'This member') +
              ' will lose access to this organization.'
            : 'The member’s previous organization roles will be restored.'
        }
        confirmText={
          membershipAction?.action === 'suspend'
            ? 'Confirm suspension'
            : 'Confirm reactivation'
        }
        destructive={membershipAction?.action === 'suspend'}
        isLoading={membership.isPending}
        handleConfirm={() => {
          if (
            membershipAction &&
            isAdmin &&
            membershipAction.organizationId === organizationId
          )
            membership.mutate(membershipAction)
        }}
      >
        {membership.isError && (
          <p role='alert' className='text-sm text-destructive'>
            {membership.error.message}
          </p>
        )}
      </ConfirmDialog>
    </div>
  )
}
