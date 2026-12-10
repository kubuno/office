import { useQuery } from '@tanstack/react-query'
import { api } from '@kubuno/sdk'

/**
 * Demo mode, as reported by the office server (`GET /office/demo`). The server
 * is the source of truth: the core hands it `KUBUNO_DEMO_MODE` when the whole
 * instance is a public demo. In the demo no font can be imported from a
 * third-party address.
 */
export function useOfficeDemo(): boolean {
  const { data } = useQuery({
    queryKey: ['office-module-demo'],
    queryFn: () => api.get<{ demo?: boolean }>('/office/demo').then(r => r.data),
    staleTime: Infinity,
  })
  return data?.demo === true
}
