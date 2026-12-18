export const ERROR_COPY_KEYS = Object.freeze({
  case_expired: 'expired', session_required: 'sessionError', not_found: 'expired',
  off_topic: 'offTopic', unreadable_document: 'unreadable', rate_limited: 'rateLimited',
  unsupported_file: 'unsupportedFile', file_too_large: 'oversizedFile',
  provider_unavailable: 'analysisUnavailable', service_unavailable: 'requestFail',
  budget_limit_reached: 'budgetLimit', chat_limit_reached: 'chatLimit',
  unsupported_language: 'languageUnsupported', invalid_request: 'requestFail',
  internal_error: 'requestFail', forbidden: 'sessionError', bad_request: 'requestFail',
});
export function errorCopyKey(code) { return ERROR_COPY_KEYS[code] || null; }
