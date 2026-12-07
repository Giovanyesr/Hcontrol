import { generateSecret, generateURI, verifySync } from 'otplib'

export function generateTOTPSecret(): { secret: string; uri: string } {
  const secret = generateSecret()
  const uri = generateURI({ algorithm: 'sha1', digits: 6, period: 30, secret, issuer: 'HControl', label: 'admin' })
  return { secret, uri }
}

export function verifyTOTPToken(token: string, secret: string): boolean {
  try {
    const result = verifySync({ token, secret })
    return 'delta' in result
  } catch {
    return false
  }
}
