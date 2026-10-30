function sanitizeString(input, maxLength = 50) {
  if (typeof input !== 'string') return '';
  
  // Strip HTML tags and dangerous characters
  let sanitized = input
    .replace(/<[^>]*>/g, '') // remove HTML tags
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .trim();

  if (sanitized.length > maxLength) {
    sanitized = sanitized.substring(0, maxLength);
  }

  return sanitized;
}

module.exports = { sanitizeString };
