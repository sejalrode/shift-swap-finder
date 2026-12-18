export async function api(path, method = 'GET', body) {
  const response = await fetch(`/api/${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null) {
    const message = !response.ok && typeof data?.error === 'string' && data.error.trim()
      ? data.error
      : 'The request failed. Please try again.'
    throw Object.assign(new Error(message), { status: response.status })
  }
  return data
}
