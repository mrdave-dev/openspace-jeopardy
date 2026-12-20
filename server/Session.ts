export interface Session {
  // To recognize the user's api requests
  browserIds: string[]
  isConnected: boolean
  lastSeenAt: number
  sessionId: string
  userId: string
  username: string
}
