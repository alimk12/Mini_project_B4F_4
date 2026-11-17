export const GRACE_SECONDS = 10;
export const MAX_RUNS_PER_PROBLEM = 20;
export const MAX_CODE_LENGTH = 10_000;
export const MIN_MCQ_QUESTIONS_TO_PUBLISH = 5;
export const MIN_CODING_PROBLEMS_TO_PUBLISH = 1;
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 6;
export const MIN_SAMPLE_CASES = 1;
export const MIN_HIDDEN_CASES = 3;
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_POINTS = 100;
export const FOCUS_VIOLATION_LIMIT = 2;
export const CLIPBOARD_VIOLATION_LIMIT = 3;
export const VIOLATION_DEDUPE_SECONDS = 2;
export const ATTEMPT_SESSION_HEADER = 'x-attempt-session';

// Auth messages
export const MSG_FULL_NAME_REQUIRED = 'Full name is required.';
export const MSG_VALID_EMAIL_REQUIRED = 'A valid email address is required.';
export const MSG_PASSWORD_MIN_LENGTH = 'Password must be at least 8 characters.';
export const MSG_EMAIL_ALREADY_EXISTS = 'An account with this email already exists.';
export const MSG_INVALID_CREDENTIALS = 'Invalid email or password.';
export const MSG_PLEASE_SIGN_IN = 'Please sign in to continue.';
export const MSG_FORBIDDEN = 'You do not have permission to do this.';

// Results & Query messages
export const MSG_ATTEMPT_NOT_FOUND = 'Attempt not found.';
export const MSG_BAD_TEST_ID = 'testId must be a positive whole number.';
export const MSG_BAD_STATUS = 'status must be IN_PROGRESS, SUBMITTED, EXPIRED or TERMINATED.';
export const LABEL_EXPIRED = 'Expired — not submitted';
export const LABEL_TERMINATED_PREFIX = 'Terminated — exam rules violated';

// Integrity messages
export const MSG_UNKNOWN_VIOLATION_TYPE = 'Unknown violation type.';
export const MSG_OTHER_SESSION =
  'This attempt is open in another window or device. Open it again from My Tests to continue here.';
export const WARNING_FOCUS_1 =
  'You left full screen or switched away from the exam. If it happens again, your exam will end.';
export const WARNING_CLIPBOARD_1 =
  'Copy and paste are not allowed during the exam. Warning 1 of 2. A third attempt ends your exam.';
export const WARNING_CLIPBOARD_2 =
  'Copy and paste are not allowed during the exam. Warning 2 of 2. The next attempt ends your exam.';
export const REASON_FOCUS_LIMIT = 'Left full screen or switched away from the exam 2 times.';
export const REASON_CLIPBOARD_LIMIT = 'Tried to copy or paste 3 times.';

