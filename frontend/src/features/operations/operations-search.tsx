import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Search } from 'lucide-react'
import type { FormEvent } from 'react'
import type { OperationSearchResult } from '@/api/client'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatMinor } from './operations-display'

export function OperationsSearch({
  queryText,
  setQueryText,
  onSubmit,
  isPending,
  results,
}: {
  queryText: string
  setQueryText: (value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  isPending: boolean
  results?: OperationSearchResult[]
}) {
  return (
    <Card className='min-w-0'>
      <CardHeader>
        <CardDescription>
          Exact payment and correlation ID lookup
        </CardDescription>
        <CardTitle>Search financial operations</CardTitle>
      </CardHeader>
      <CardContent>
        <form className='flex flex-col gap-2 sm:flex-row' onSubmit={onSubmit}>
          <Label htmlFor='operations-search' className='sr-only'>
            Payment, operation, event or correlation ID
          </Label>
          <Input
            id='operations-search'
            value={queryText}
            onChange={(event) => setQueryText(event.target.value)}
            placeholder='Payment, operation, event or correlation ID'
            minLength={3}
            maxLength={80}
          />
          <Button
            type='submit'
            disabled={queryText.trim().length < 3 || isPending}
          >
            <Search size={15} />
            {isPending ? 'Searching…' : 'Search'}
          </Button>
        </form>
        {results && (
          <div className='mt-4 min-w-0 overflow-x-auto'>
            <p className='mb-2 text-sm text-muted-foreground'>
              {results.length} matching records in this organization
            </p>
            {results.length === 0 ? (
              <p className='text-sm text-muted-foreground'>
                No matching payment, event, audit entry or correlation ID.
              </p>
            ) : (
              <Table className='w-full min-w-[650px] text-left text-sm'>
                <TableHeader>
                  <TableRow className='border-b text-xs text-muted-foreground'>
                    <TableHead className='px-2 py-2'>Record</TableHead>
                    <TableHead className='px-2 py-2'>State</TableHead>
                    <TableHead className='px-2 py-2'>Description</TableHead>
                    <TableHead className='px-2 py-2'>Correlation ID</TableHead>
                    <TableHead className='px-2 py-2'>Time</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {results.map((result) => (
                    <TableRow
                      className='border-b'
                      key={`${result.resultType}-${result.resultId}`}
                    >
                      <TableCell className='px-2 py-3'>
                        <Badge variant='outline'>
                          {result.resultType.replaceAll('_', ' ')}
                        </Badge>
                        <code className='mt-1 block max-w-48 truncate text-xs text-muted-foreground'>
                          {result.resultId}
                        </code>
                      </TableCell>
                      <TableCell className='px-2 py-3'>
                        {result.externalStatus
                          ? `${result.status} · ${result.externalStatus}`
                          : (result.status ?? '—')}
                      </TableCell>
                      <TableCell className='px-2 py-3'>
                        {formatMinor(result.amountMinor) ?? result.description}
                      </TableCell>
                      <TableCell className='px-2 py-3'>
                        <code className='block max-w-48 truncate text-xs'>
                          {result.correlationId ?? '—'}
                        </code>
                      </TableCell>
                      <TableCell className='px-2 py-3 text-xs text-muted-foreground'>
                        {new Date(result.occurredAt).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
