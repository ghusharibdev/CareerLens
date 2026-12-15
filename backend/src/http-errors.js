export class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function requiredText(value, field, maxLength) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new RequestError(400, `${field} is required.`);
  }
  const text = value.trim();
  if (text.length > maxLength) {
    throw new RequestError(400, `${field} must be at most ${maxLength} characters.`);
  }
  return text;
}
