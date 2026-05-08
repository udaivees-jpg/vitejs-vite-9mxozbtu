// Sanitize user input to prevent XSS attacks
export function sanitizeInput(input: string, maxLength: number = 255): string {
  if (!input) return ''

  // Remove any HTML/script tags
  let sanitized = input
    .replace(/<[^>]*>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .trim()

  // Truncate to max length
  if (sanitized.length > maxLength) {
    sanitized = sanitized.slice(0, maxLength)
  }

  return sanitized
}

// Validate phone number format
export function validatePhone(phone: string): boolean {
  if (!phone) return false
  // Must start with + and contain only digits, +, -, (, ), and spaces
  const phoneRegex = /^\+?[1-9]\d{1,14}$/
  return phoneRegex.test(phone.replace(/[\s\-()]/g, ''))
}

// Validate email format
export function validateEmail(email: string): boolean {
  if (!email) return false
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email) && email.length <= 254
}

// Validate currency amount
export function validateAmount(amount: any): boolean {
  const num = parseFloat(amount)
  return !isNaN(num) && num > 0 && num <= 999999999
}

// Validate OTP format (6 digits)
export function validateOTP(otp: string): boolean {
  return /^\d{6}$/.test(otp)
}

// Prevent request forgery by validating data types and ranges
export function validateSaleData(data: any): boolean {
  if (!data) return false

  const amount = parseFloat(data.amount)
  if (isNaN(amount) || amount <= 0 || amount > 999999999) return false

  sanitizeInput(String(data.description || ''), 500)
  const saleDate = data.sale_date

  // Ensure sale_date is valid ISO date
  if (!saleDate || isNaN(new Date(saleDate).getTime())) return false

  // Sale date cannot be in the future
  if (new Date(saleDate) > new Date()) return false

  return true
}

// Validate profile data
export function validateProfileData(data: any): boolean {
  if (!data) return false

  const fullName = sanitizeInput(String(data.full_name || ''), 100)
  if (!fullName || fullName.length < 2) return false

  if (data.phone && !validatePhone(data.phone)) return false

  const region = sanitizeInput(String(data.region || ''), 100)
  if (region && region.length < 2) return false

  return true
}
