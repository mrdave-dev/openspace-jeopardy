const MAX_USERNAME_LENGTH = 40

/* The username without surrounding spaces, or null if it can't be used */
export function getValidUsername(username: unknown) {
  if (typeof username !== 'string') return null
  const trimmed = username.trim()
  return trimmed && trimmed.length <= MAX_USERNAME_LENGTH ? trimmed : null
}
