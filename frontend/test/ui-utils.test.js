import test from 'node:test';
import assert from 'node:assert/strict';
import { errorCopyKey } from '../src/api-errors.js';
import { buildFamilyShareUrl } from '../src/share.js';

test('API errors map stable codes to distinct UI messages', () => {
  assert.equal(errorCopyKey('off_topic'), 'offTopic');
  assert.equal(errorCopyKey('case_expired'), 'expired');
  assert.equal(errorCopyKey('provider_unavailable'), 'analysisUnavailable');
  assert.equal(errorCopyKey('rate_limited'), 'rateLimited');
  assert.equal(errorCopyKey('budget_limit_reached'), 'budgetLimit');
  assert.equal(errorCopyKey('chat_limit_reached'), 'chatLimit');
  assert.equal(errorCopyKey('unknown'), null);
});

test('family-share link safely encodes the summary', () => {
  const summary = 'Notice & bill\\nDue: 20 June 2026';
  const url = buildFamilyShareUrl(summary);
  assert.equal(url, `https://wa.me/?text=${encodeURIComponent(summary)}`);
  assert.equal(new URL(url).searchParams.get('text'), summary);
});
