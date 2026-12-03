import { createContext, useContext } from 'react'
import type { Customer } from '@/api/client'

export const CustomerContext = createContext<Customer | null>(null)

export function useCustomer() {
  const customer = useContext(CustomerContext)
  if (!customer) throw new Error('Missing authenticated customer')
  return customer
}
