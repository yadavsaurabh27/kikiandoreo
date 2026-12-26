import { projectId, publicAnonKey } from '../utils/supabase/info'

const baseUrl = `https://${projectId}.supabase.co/functions/v1/relationship-server/make-server-5ead9355`

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message)
  }
}

async function request(route: string, options: RequestInit = {}, adminToken?: string) {
  let response: Response
  try {
    response = await fetch(`${baseUrl}/${route}`, {
      ...options,
      signal: AbortSignal.timeout(12000),
      headers: {
        Authorization: `Bearer ${publicAnonKey}`,
        'Content-Type': 'application/json',
        ...(adminToken ? { 'X-Admin-Token': adminToken } : {}),
        ...options.headers,
      },
    })
  } catch {
    throw new ApiError('The backend could not be reached. Deploy the Supabase “server” Edge Function, then try again.', 0)
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    if (response.status === 404) {
      throw new ApiError('The backend function is not deployed at the configured URL.', 404)
    }
    throw new ApiError(body?.error || 'Something went wrong. Please try again.', response.status)
  }
  return response.json()
}

export async function submitToSupabase(
  route: 'messages' | 'check-ins' | 'invites',
  payload: Record<string, unknown>,
) {
  return request(route, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export const getInvitation = () => request('invitation')

export const adminLogin = (password: string) =>
  request('admin/login', { method: 'POST', body: JSON.stringify({ password }) })

export const getAdminOverview = (token: string) => request('admin/overview', {}, token)

export const saveInvitation = (token: string, invite: Record<string, string>) =>
  request('admin/invitation', { method: 'PUT', body: JSON.stringify(invite) }, token)

export const adminLogout = (token: string) =>
  request('admin/logout', { method: 'POST' }, token)
