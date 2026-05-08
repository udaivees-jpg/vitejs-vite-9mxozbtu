export function sanitizeInput(input: string, maxLength: number = 255): string {
  if (!input) return '';
  let sanitized = input
    .replace(/<[^>]*>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .trim();
  if (sanitized.length > maxLength) sanitized = sanitized.slice(0, maxLength);
  return sanitized;
}

export function validatePhone(phone: string): boolean {
  if (!phone) return false;
  return /^\+?[1-9]\d{1,14}$/.test(phone.replace(/[\s\-()]/g, ''));
}

export function validateEmail(email: string): boolean {
  if (!email) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

export function validateOTP(otp: string): boolean {
  return /^\d{6}$/.test(otp);
}

export function validateSaleData(data: any): boolean {
  if (!data) return false;
  const amount = parseFloat(data.amount);
  if (isNaN(amount) || amount <= 0 || amount > 999999999) return false;
  const saleDate = data.sale_date;
  if (!saleDate || isNaN(new Date(saleDate).getTime())) return false;
  if (new Date(saleDate) > new Date()) return false;
  return true;
}

export function validateProfileData(data: any): boolean {
  if (!data) return false;
  const fullName = sanitizeInput(String(data.full_name || ''), 100);
  if (!fullName || fullName.length < 2) return false;
  if (data.phone && !validatePhone(data.phone)) return false;
  return true;
}
