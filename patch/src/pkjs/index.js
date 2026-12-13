// AppKeys
var KEY_CONTACT_INDEX = 0;
var KEY_VOICE_TEXT = 1;
var KEY_ERROR = 2;
var KEY_STATUS = 3;
var KEY_CONTACT_NAMES = 4;
var KEY_QUIT_AFTER_SEND = 5;
var KEY_AUTH_STATE = 6;
var KEY_CANNED_LABELS = 7;
var KEY_CANNED_INDEX = 8;

var AUTH_STATE_OK = 1;
var AUTH_STATE_REAUTH_REQUIRED = 2;

var MAX_CANNED_MESSAGES = 10;
var MAX_CANNED_MESSAGE_LENGTH = 140;
var CANNED_LABEL_MAX_CHARS = 28;

var CONTACT_EMOJI_DEFAULT_CODE = '1F603';
var CONTACT_EMOJI_ALLOWED_CODES = [
  '1F601',
  '1F602',
  '1F603',
  '1F604',
  '1F605',
  '1F606',
  '1F609',
  '1F60A',
  '1F60B',
  '1F60C',
  '1F60D',
  '1F60F',
  '1F612',
  '1F613',
  '1F614',
  '1F616',
  '1F618',
  '1F61A',
  '1F61C',
  '263A',
  '1F607',
  '1F608',
  '1F60E',
  '1F610',
  '1F611',
  '1F615',
  '1F617',
  '1F619',
  '1F61B',
  '1F61F',
  '1F626',
  '1F627',
  '1F62C',
  '1F62E',
  '1F62F',
  '1F634',
  '1F636',
  '1F425',
  '2764',
  '1F493',
  '1F61D',
  '1F61E',
  '1F620',
  '1F621',
  '1F622',
  '1F623',
  '1F624',
  '1F625',
  '1F628',
  '1F629',
  '1F62A',
  '1F62B',
  '1F62D',
  '1F630',
  '1F631',
  '1F632',
  '1F633',
  '1F635',
  '1F637',
  '1F600',
  '1F494',
  '1F495',
  '1F496',
  '1F497',
  '1F498',
  '1F49D',
  '1F49E',
  '1F49F',
  '1F37A',
  '1F37B',
  '1F389',
  '270B',
  '270C',
  '1F44D',
  '1F44E',
  '1F64F',
  '1F4A9'
];
/** @type {{[key: string]: boolean}} */
var CONTACT_EMOJI_LOOKUP = {};

for (
  var emojiIndex = 0;
  emojiIndex < CONTACT_EMOJI_ALLOWED_CODES.length;
  emojiIndex++
) {
  CONTACT_EMOJI_LOOKUP[CONTACT_EMOJI_ALLOWED_CODES[emojiIndex]] = true;
}

var TOKEN_REFRESH_BUFFER_MS = 10 * 60 * 1000;
var TOKEN_REFRESH_TIMEOUT_MS = 15 * 1000;
var TOKEN_REFRESH_MAX_ATTEMPTS = 3;
var TOKEN_REFRESH_BASE_RETRY_MS = 1200;
var DEBUG_HEARTBEAT_STORAGE_KEY = 'patch_pkjs_debug_heartbeat';

/**
 * @typedef {{code: string, message: string, retryable: boolean, requiresReauth: boolean, status?: number, errorCode?: string, errorDescription?: string, isSpaRestriction?: boolean, responseText?: string}} TokenError
 * @typedef {{accessToken: string, refreshToken: string, expiresIn: number, tokenType: string, scope: string, clientId: string, tenantId: string, redirectUri: string, expiresAt: number}} GraphSettings
 * @typedef {Partial<GraphSettings>} TokenData
 * @typedef {{name: string, phone: string, emoji: string}} Contact
 * @typedef {{contacts: Contact[], cannedMessages: string[], graph: GraphSettings, targetEmail: string, quitAfterSend: boolean, allLowercase: boolean, removeTrailingPeriod: boolean}} Settings
 * @typedef {{clientId: string, tenantId: string, redirectUri: string, scope: string, hasInvalidClientId: boolean}} AuthConfig
 * @typedef {{code: string, codeVerifier: string, redirectUri: string, state: string, clientId: string, tenantId: string, scope: string}} GraphAuthPayload
 * @typedef {{[key: string]: string|number|boolean}} AppMessage
 * @typedef {function(?TokenError, (string|null)=): void} TokenCallback
 * @typedef {function(?TokenError, (TokenData|null)=): void} TokenDataCallback
 * @typedef {{reauthMessage?: string, spaRestrictionMessage?: string, retryCode?: string, retryMessage?: string, failureCode?: string, failureMessagePrefix?: string}} TokenFailureOptions
 */

/** @type {Array<TokenCallback>} */
var s_refreshWaiters = [];
var s_refreshInFlight = false;

Pebble.addEventListener('appmessage', function (e) {
  console.debug(
    'Appmessage payload keys: ' + Object.keys(e.payload || {}).join(',')
  );

  handleAppMessage(e);
});

/**
 * @param {string} text
 */
function sendErrorToWatch(text) {
  /** @type {AppMessage} */
  var msg = {};
  msg[KEY_ERROR] = text;
  Pebble.sendAppMessage(msg);
}

/**
 * @param {boolean} isCannedSelection
 * @param {number} cannedIndex
 * @param {string|undefined} voiceText
 * @param {Settings} settings
 * @returns {string|null} Message text, or null after an error was sent to the watch.
 */
function resolveRawMessageText(
  isCannedSelection,
  cannedIndex,
  voiceText,
  settings
) {
  if (isCannedSelection) {
    if (
      cannedIndex < 0 ||
      !settings.cannedMessages ||
      !settings.cannedMessages[cannedIndex]
    ) {
      console.log('ERROR: Invalid canned message selection');
      sendErrorToWatch('Invalid canned message selected');
      return null;
    }

    var cannedText = String(settings.cannedMessages[cannedIndex] || '');
    if (!cannedText.length) {
      console.log('ERROR: Empty canned message text');
      sendErrorToWatch('Selected canned message is empty');
      return null;
    }

    return cannedText;
  }

  if (!voiceText || !voiceText.length) {
    console.log('ERROR: Empty voice message');
    sendErrorToWatch('No voice message recorded');
    return null;
  }

  return String(voiceText);
}

// Function to handle app messages
/**
 * @param {PebbleEvent} e
 */
function handleAppMessage(e) {
  console.log('=== MESSAGE HANDLER TRIGGERED ===');

  var dict = e.payload || {};
  var index = dict[KEY_CONTACT_INDEX];
  var text = dict[KEY_VOICE_TEXT];
  var cannedIndex = dict[KEY_CANNED_INDEX];
  var isCannedSelection = typeof cannedIndex === 'number';
  var s = getSettings();

  console.log(
    'Message metadata: contactIndex=' +
      index +
      ', hasVoiceText=' +
      Boolean(text) +
      ', cannedIndex=' +
      (isCannedSelection ? cannedIndex : 'none')
  );

  // Validation
  if (typeof index !== 'number' || !s.contacts[index]) {
    console.log('ERROR: Invalid contact index');
    sendErrorToWatch('Invalid contact selected');
    return;
  }

  var rawMessageText = resolveRawMessageText(
    isCannedSelection,
    cannedIndex,
    text,
    s
  );
  if (rawMessageText === null) {
    return;
  }

  if (!s.graph || (!s.graph.accessToken && !s.graph.refreshToken)) {
    console.log('ERROR: Missing access token');
    sendErrorToWatch('Missing access token - please sign in');
    sendAuthStateToWatch(AUTH_STATE_REAUTH_REQUIRED);
    return;
  }

  if (!s.targetEmail) {
    console.log('ERROR: Missing target email');
    sendErrorToWatch('Missing target email - check settings');
    return;
  }

  var contact = s.contacts[index];
  var outgoingMessageText = formatOutgoingMessageText(rawMessageText, s);

  console.log(
    'Sending ' +
      (isCannedSelection ? 'canned' : 'dictated') +
      ' message for contactIndex=' +
      index
  );

  // Send status update to watch
  /** @type {AppMessage} */
  var statusMsg = {};
  statusMsg[KEY_STATUS] = 'Authenticating...';
  Pebble.sendAppMessage(statusMsg);

  // Ensure we have a valid token before sending. If Graph still rejects the
  // token (revoked early, clock skew), force one refresh and retry before
  // telling the user to sign in again.
  /**
   * @param {boolean} forceRefresh
   */
  function attemptSend(forceRefresh) {
    ensureValidToken(
      function (error, accessToken) {
        if (error) {
          console.log(
            'ERROR: Token validation failed: ' + JSON.stringify(error)
          );
          /** @type {AppMessage} */
          var tokenErrorMsg = {};
          tokenErrorMsg[KEY_ERROR] = getTokenErrorMessage(error);
          Pebble.sendAppMessage(tokenErrorMsg);

          if (error.requiresReauth) {
            sendAuthStateToWatch(AUTH_STATE_REAUTH_REQUIRED);
          }
          return;
        }

        console.log('Token validated successfully, proceeding with email send');
        var onUnauthorized = forceRefresh
          ? null
          : function () {
              console.log(
                'Graph returned 401; forcing token refresh and retrying once'
              );
              attemptSend(true);
            };
        sendEmailWithToken(
          /** @type {string} */ (accessToken),
          contact,
          outgoingMessageText,
          s.targetEmail,
          onUnauthorized
        );
      },
      { forceRefresh: forceRefresh }
    );
  }

  attemptSend(false);
}

/**
 * @param {string} messageText
 * @param {?Settings} settings
 * @returns {string}
 */
function formatOutgoingMessageText(messageText, settings) {
  var text = String(messageText || '');
  if (settings && settings.removeTrailingPeriod) {
    text = text.replace(/\.$/, '');
  }
  if (settings && settings.allLowercase) {
    text = text.toLowerCase();
  }
  return text;
}

// Separate function to handle the actual email sending
/**
 * @param {string} accessToken
 * @param {Contact} contact
 * @param {string} messageText
 * @param {string} targetEmail
 * @param {?function(): void} onUnauthorized
 */
function sendEmailWithToken(
  accessToken,
  contact,
  messageText,
  targetEmail,
  onUnauthorized
) {
  console.log('Sending email with validated token...');

  // Create the JSON object for iOS Shortcut processing.
  // `recipient` carries the raw configured destination (phone or email string).
  var messageData = {
    message: messageText,
    recipient: String(contact.phone || '').trim(),
    name: String(contact.name || '').trim()
  };

  var emailBody = JSON.stringify(messageData);
  console.log('Prepared iOS Shortcut payload for send (content redacted).');

  // Construct Graph sendMail payload
  var body = {
    message: {
      subject: 'NEW TEXT MESSAGE',
      body: { contentType: 'Text', content: emailBody },
      toRecipients: [{ emailAddress: { address: targetEmail } }]
    },
    saveToSentItems: true
  };

  // Update status
  /** @type {AppMessage} */
  var statusMsg = {};
  statusMsg[KEY_STATUS] = 'Sending email...';
  Pebble.sendAppMessage(statusMsg);

  console.log('Sending email via Microsoft Graph...');
  console.log('Request URL: https://graph.microsoft.com/v1.0/me/sendMail');
  console.log('Request body prepared (content redacted).');

  // Try modern fetch first, fallback to XMLHttpRequest
  if (typeof fetch === 'function') {
    sendEmailWithFetch(accessToken, body, contact, onUnauthorized);
  } else {
    sendEmailWithXHR(accessToken, body, contact, onUnauthorized);
  }
}

/**
 * @param {string} accessToken
 * @param {object} body
 * @param {Contact} contact
 * @param {?function(): void} onUnauthorized
 */
function sendEmailWithFetch(accessToken, body, contact, onUnauthorized) {
  console.log('Using fetch API for email sending...');

  var timeoutPromise = new Promise(function (resolve, reject) {
    setTimeout(function () {
      console.log('TIMEOUT: Email request timed out after 30 seconds');
      reject(new Error('Request timeout after 30 seconds'));
    }, 30000);
  });

  var fetchPromise = fetch('https://graph.microsoft.com/v1.0/me/sendMail', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + accessToken,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  }).then(function (response) {
    console.log('Email API response status: ' + response.status);

    if (response.status === 202 || response.status === 200) {
      console.log('SUCCESS: Email sent successfully via fetch');
      return { success: true, status: response.status };
    } else {
      return response.text().then(function (errorText) {
        console.log('Email API error body: ' + errorText);
        throw new Error('HTTP ' + response.status + ': ' + errorText);
      });
    }
  });

  Promise.race([fetchPromise, timeoutPromise])
    .then(function () {
      console.log('Email sending completed successfully!');
      clearSendError();
      /** @type {AppMessage} */
      var msg = {};
      msg[KEY_STATUS] = 'Email sent to ' + contact.name + '!';
      Pebble.sendAppMessage(msg);
    })
    .catch(function (err) {
      handleEmailError(err, contact, onUnauthorized);
    });
}

/**
 * @param {string} accessToken
 * @param {object} body
 * @param {Contact} contact
 * @param {?function(): void} onUnauthorized
 */
function sendEmailWithXHR(accessToken, body, contact, onUnauthorized) {
  console.log('Using XMLHttpRequest for email sending...');

  var xhr = new XMLHttpRequest();
  xhr.timeout = 30000; // 30 second timeout

  xhr.onreadystatechange = function () {
    if (xhr.readyState === 4) {
      console.log('Email XHR response - status: ' + xhr.status);

      if (xhr.status === 202 || xhr.status === 200) {
        console.log('SUCCESS: Email sent successfully via XHR');
        clearSendError();
        /** @type {AppMessage} */
        var msg = {};
        msg[KEY_STATUS] = 'Email sent to ' + contact.name + '!';
        Pebble.sendAppMessage(msg);
      } else {
        console.log('Email XHR error: ' + xhr.responseText);
        var error = new Error('HTTP ' + xhr.status + ': ' + xhr.responseText);
        handleEmailError(error, contact, onUnauthorized);
      }
    }
  };

  xhr.ontimeout = function () {
    console.log('Email XHR timed out');
    var error = new Error('Request timeout after 30 seconds');
    handleEmailError(error, contact);
  };

  xhr.onerror = function () {
    console.log('Email XHR network error');
    var error = new Error('Network error during email send');
    handleEmailError(error, contact);
  };

  xhr.open('POST', 'https://graph.microsoft.com/v1.0/me/sendMail');
  xhr.setRequestHeader('Authorization', 'Bearer ' + accessToken);
  xhr.setRequestHeader('Content-Type', 'application/json');
  xhr.send(JSON.stringify(body));
}

/**
 * @param {string} text
 * @param {string[]} needles
 * @returns {boolean}
 */
function containsAnyNeedle(text, needles) {
  for (var i = 0; i < needles.length; i++) {
    if (text.indexOf(needles[i]) !== -1) {
      return true;
    }
  }
  return false;
}

/**
 * @param {string} errorMsg
 * @param {string} lowerMsg
 * @param {boolean} isUnauthorized
 * @param {number} status
 * @returns {string}
 */
function toEmailErrorMessage(errorMsg, lowerMsg, isUnauthorized, status) {
  if (isUnauthorized) {
    return 'Access token expired - please sign in again';
  }

  if (status === 403) {
    return 'Permission denied - check token permissions';
  }

  if (status === 400) {
    return 'Invalid email format';
  }

  if (status === 429) {
    return 'Outlook is rate limiting sends - wait and retry';
  }

  if (lowerMsg.indexOf('timeout') !== -1) {
    return 'Request timed out - check connection';
  }

  if (containsAnyNeedle(lowerMsg, ['network', 'fetch'])) {
    return 'Network error - check connection';
  }

  return 'Email sending failed: ' + errorMsg;
}

/**
 * @param {Error} err
 * @param {Contact} contact
 * @param {?function(): void} [onUnauthorized]
 */
function handleEmailError(err, contact, onUnauthorized) {
  console.log('ERROR: Email sending failed');
  console.log('Error details: ' + err);

  var errorMsg = String((err && err.message) || err);
  var lowerMsg = errorMsg.toLowerCase();
  // Classify by the HTTP status at the start of the message, not by digits that
  // happen to appear anywhere in Graph's response body (request IDs, dates).
  var statusMatch = errorMsg.match(/^HTTP (\d{3})/);
  var status = statusMatch ? Number(statusMatch[1]) : 0;
  var isUnauthorized =
    status === 401 || lowerMsg.indexOf('unauthorized') !== -1;

  if (isUnauthorized && typeof onUnauthorized === 'function') {
    onUnauthorized();
    return;
  }

  rememberSendError(status, errorMsg);

  var userMessage = toEmailErrorMessage(
    errorMsg,
    lowerMsg,
    isUnauthorized,
    status
  );

  /** @type {AppMessage} */
  var msg = {};
  msg[KEY_ERROR] = userMessage;
  Pebble.sendAppMessage(msg);

  if (
    userMessage.indexOf('sign in') !== -1 ||
    userMessage.indexOf('expired') !== -1
  ) {
    sendAuthStateToWatch(AUTH_STATE_REAUTH_REQUIRED);
  }
}

// Last Graph sendMail failure, shown on the config page (Graph error code and
// message only; the response body never contains tokens).
var LAST_SEND_ERROR_STORAGE_KEY = 'patch_last_send_error';

/**
 * @param {number} status
 * @param {string} rawMessage
 */
function rememberSendError(status, rawMessage) {
  var text = String(rawMessage || '');
  var bodyStart = text.indexOf('{');
  var detail = '';

  if (bodyStart !== -1) {
    try {
      var body = JSON.parse(text.slice(bodyStart));
      var graphError = (body && body.error) || {};
      detail = [graphError.code, graphError.message].filter(Boolean).join(': ');
    } catch (e) {
      detail = '';
    }
  }

  if (!detail) {
    detail = text.replace(/^HTTP \d{3}:\s*/, '');
  }
  if (detail.length > 200) {
    detail = detail.slice(0, 200) + '...';
  }

  try {
    localStorage.setItem(
      LAST_SEND_ERROR_STORAGE_KEY,
      (status ? 'HTTP ' + status + ': ' : '') +
        detail +
        ' (' +
        new Date().toLocaleString() +
        ')'
    );
  } catch (e) {
    console.log('Unable to store last send error: ' + e);
  }
}

function clearSendError() {
  try {
    localStorage.removeItem(LAST_SEND_ERROR_STORAGE_KEY);
  } catch (e) {
    // ignore
  }
}

function getLastSendError() {
  try {
    return String(localStorage.getItem(LAST_SEND_ERROR_STORAGE_KEY) || '');
  } catch (e) {
    return '';
  }
}

// Remove Clay completely - use traditional Pebble configuration

// Settings functions
/**
 * @param {string|undefined} code
 * @returns {string}
 */
function normalizeEmojiCode(code) {
  var v = String(code || '')
    .trim()
    .toUpperCase();
  if (!v) {
    return '';
  }

  return CONTACT_EMOJI_LOOKUP[v] ? v : '';
}

/**
 * @param {string} code
 * @returns {string}
 */
function emojiCharFromCode(code) {
  var normalized = normalizeEmojiCode(code);
  if (!normalized) {
    return '';
  }

  if (typeof String.fromCodePoint !== 'function') {
    return '';
  }

  try {
    return String.fromCodePoint(parseInt(normalized, 16));
  } catch (e) {
    return '';
  }
}

/**
 * @param {Partial<Contact>|null|undefined} contact
 * @returns {Contact}
 */
function normalizeContact(contact) {
  var c = contact || {};
  return {
    name: String(c.name || '').trim(),
    phone: String(c.phone || '').trim(),
    emoji: normalizeEmojiCode(c.emoji)
  };
}

/**
 * @param {unknown} contacts
 * @returns {Contact[]}
 */
function normalizeContacts(contacts) {
  var list = Array.isArray(contacts) ? contacts : [];
  var normalized = [];

  for (var i = 0; i < list.length; i++) {
    var entry = normalizeContact(list[i]);
    if (entry.name && entry.phone) {
      normalized.push(entry);
    }
  }

  return normalized;
}

/**
 * @param {unknown} messages
 * @returns {string[]}
 */
function normalizeCannedMessages(messages) {
  var list = Array.isArray(messages) ? messages : [];
  var normalized = [];

  for (var i = 0; i < list.length; i++) {
    var raw = list[i];
    var text = typeof raw === 'string' ? raw : raw && raw.text;
    text = String(text || '')
      .replace(/[\r\n]+/g, ' ')
      .trim();

    if (!text) {
      continue;
    }

    if (text.length > MAX_CANNED_MESSAGE_LENGTH) {
      text = text.slice(0, MAX_CANNED_MESSAGE_LENGTH);
    }

    normalized.push(text);
    if (normalized.length >= MAX_CANNED_MESSAGES) {
      break;
    }
  }

  return normalized;
}

/**
 * @param {string} messageText
 * @returns {string}
 */
function toCannedLabel(messageText) {
  var label = String(messageText || '').trim();
  if (label.length <= CANNED_LABEL_MAX_CHARS) {
    return label;
  }

  var trimmedLength = CANNED_LABEL_MAX_CHARS - 3;
  if (trimmedLength < 1) {
    return label.slice(0, CANNED_LABEL_MAX_CHARS);
  }

  return label.slice(0, trimmedLength).trim() + '...';
}

/**
 * @param {unknown} cannedMessages
 * @returns {string}
 */
function buildCannedLabelsPayload(cannedMessages) {
  var list = normalizeCannedMessages(cannedMessages);
  return list
    .map(function (messageText) {
      return toCannedLabel(messageText);
    })
    .join('\n');
}

/**
 * @param {Partial<GraphSettings>|null|undefined} graph
 * @returns {GraphSettings}
 */
function normalizeGraphForStorage(graph) {
  var g = graph || {};

  return {
    accessToken: String(g.accessToken || ''),
    refreshToken: String(g.refreshToken || ''),
    expiresIn: Number(g.expiresIn || 0),
    tokenType: String(g.tokenType || ''),
    scope: String(g.scope || ''),
    clientId: String(g.clientId || ''),
    tenantId: String(g.tenantId || ''),
    redirectUri: String(g.redirectUri || ''),
    expiresAt: Number(g.expiresAt || 0)
  };
}

/**
 * @param {Partial<Settings>|null|undefined} settings
 * @returns {string}
 */
function getSettingsLogSummary(settings) {
  var s = settings || {};
  var graph = s.graph || /** @type {Partial<GraphSettings>} */ ({});
  var contacts = Array.isArray(s.contacts) ? s.contacts : [];
  var cannedMessages = Array.isArray(s.cannedMessages) ? s.cannedMessages : [];

  return JSON.stringify({
    contactsCount: contacts.length,
    cannedMessagesCount: cannedMessages.length,
    hasTargetEmail: Boolean(s.targetEmail),
    hasAccessToken: Boolean(graph.accessToken),
    hasRefreshToken: Boolean(graph.refreshToken),
    quitAfterSend: Boolean(s.quitAfterSend),
    allLowercase: Boolean(s.allLowercase),
    removeTrailingPeriod: Boolean(s.removeTrailingPeriod)
  });
}

/**
 * @param {Partial<Contact>|null|undefined} contact
 * @returns {string}
 */
function getContactDisplayName(contact) {
  var c = normalizeContact(contact);
  if (!c.name) {
    return '';
  }

  var emojiCode = c.emoji || CONTACT_EMOJI_DEFAULT_CODE;
  var emojiChar = emojiCharFromCode(emojiCode);

  return emojiChar ? emojiChar + ' ' + c.name : c.name;
}

/**
 * @returns {Settings}
 */
function getSettings() {
  try {
    var parsed = JSON.parse(String(localStorage.getItem('settings'))) || {};

    return {
      contacts: normalizeContacts(parsed.contacts),
      cannedMessages: normalizeCannedMessages(parsed.cannedMessages),
      graph: normalizeGraphForStorage(parsed.graph),
      targetEmail: String(parsed.targetEmail || ''),
      quitAfterSend: Boolean(parsed.quitAfterSend),
      allLowercase: Boolean(parsed.allLowercase),
      removeTrailingPeriod: Boolean(parsed.removeTrailingPeriod)
    };
  } catch (e) {
    return {
      contacts: [],
      cannedMessages: [],
      graph: normalizeGraphForStorage(null),
      targetEmail: '',
      quitAfterSend: false,
      allLowercase: false,
      removeTrailingPeriod: false
    };
  }
}

/**
 * @param {Partial<Settings>|null|undefined} s
 */
function setSettings(s) {
  var source = s || {};
  var normalized = {
    contacts: normalizeContacts(source.contacts),
    cannedMessages: normalizeCannedMessages(source.cannedMessages),
    graph: normalizeGraphForStorage(source.graph),
    targetEmail: String(source.targetEmail || ''),
    quitAfterSend: Boolean(source.quitAfterSend),
    allLowercase: Boolean(source.allLowercase),
    removeTrailingPeriod: Boolean(source.removeTrailingPeriod)
  };

  localStorage.setItem('settings', JSON.stringify(normalized));
}

/**
 * @param {Partial<Settings>|null|undefined} settings
 * @returns {number}
 */
function getAuthState(settings) {
  var s = settings || getSettings();
  var graph = s.graph || /** @type {Partial<GraphSettings>} */ ({});
  var authConfig = getAuthConfig(s);

  if (authConfig.hasInvalidClientId) {
    return AUTH_STATE_REAUTH_REQUIRED;
  }

  if (!graph.accessToken && !graph.refreshToken) {
    return AUTH_STATE_REAUTH_REQUIRED;
  }

  if (graph.expiresAt && Date.now() >= graph.expiresAt && !graph.refreshToken) {
    return AUTH_STATE_REAUTH_REQUIRED;
  }

  return AUTH_STATE_OK;
}

/**
 * @param {number} [authState]
 */
function sendAuthStateToWatch(authState) {
  var state =
    typeof authState === 'number' ? authState : getAuthState(getSettings());
  /** @type {AppMessage} */
  var msg = {};
  msg[KEY_AUTH_STATE] = state;

  Pebble.sendAppMessage(
    msg,
    function () {
      console.log('Auth state sent: ' + state);
    },
    function (e) {
      console.log('Failed to send auth state: ' + JSON.stringify(e));
    }
  );
}

function sendContactsToWatch() {
  var s = getSettings();
  console.log('Current settings summary: ' + getSettingsLogSummary(s));
  console.log('Contacts length: ' + s.contacts.length);

  if (s.contacts.length === 0) {
    console.log('No contacts found, sending empty string');
  }

  var names = s.contacts
    .map(function (c) {
      return getContactDisplayName(c);
    })
    .join('\n');
  var authState = getAuthState(s);
  console.log(
    'Sending contacts to watch: count=' +
      s.contacts.length +
      ', authState=' +
      authState
  );
  /** @type {AppMessage} */
  var msg = {};
  msg[KEY_CONTACT_NAMES] = names;
  msg[KEY_QUIT_AFTER_SEND] = s.quitAfterSend ? 1 : 0;
  msg[KEY_AUTH_STATE] = authState;
  Pebble.sendAppMessage(
    msg,
    function () {
      console.log('Contacts sent successfully');
    },
    function (e) {
      console.log('Failed to send contacts: ' + JSON.stringify(e));
    }
  );
}

function sendCannedMessagesToWatch() {
  var s = getSettings();
  var labels = buildCannedLabelsPayload(s.cannedMessages);
  console.log(
    'Sending canned labels to watch: count=' +
      normalizeCannedMessages(s.cannedMessages).length
  );

  /** @type {AppMessage} */

  var msg = {};
  msg[KEY_CANNED_LABELS] = labels;
  Pebble.sendAppMessage(
    msg,
    function () {
      console.log('Canned messages sent successfully');
    },
    function (e) {
      console.log('Failed to send canned messages: ' + JSON.stringify(e));
    }
  );
}

Pebble.addEventListener('ready', function () {
  console.log('=== PKJS READY EVENT ===');
  console.log('Pebble object available: ' + (typeof Pebble !== 'undefined'));
  console.log(
    'sendAppMessage available: ' + (typeof Pebble.sendAppMessage === 'function')
  );

  sendContactsToWatch();
  sendCannedMessagesToWatch();

  // Proactive token refresh: if token is near expiry or expired, attempt refresh now
  // rather than waiting until the next send attempt.
  var settings = getSettings();
  var graph = settings.graph || /** @type {Partial<GraphSettings>} */ ({});
  if (graph.refreshToken && graph.expiresAt) {
    var now = Date.now();
    if (now + TOKEN_REFRESH_BUFFER_MS >= graph.expiresAt) {
      console.log(
        'Proactive token refresh on ready: token expired or near expiry'
      );
      ensureValidToken(function (error) {
        if (error) {
          console.log(
            'Proactive refresh failed: ' +
              (error.code || 'unknown') +
              ' - ' +
              (error.message || '')
          );
          if (error.requiresReauth) {
            sendAuthStateToWatch(AUTH_STATE_REAUTH_REQUIRED);
          }
        } else {
          console.log('Proactive refresh succeeded on ready');
          sendAuthStateToWatch(AUTH_STATE_OK);
        }
      });
    } else {
      sendAuthStateToWatch(AUTH_STATE_OK);
    }
  }

  if (localStorage.getItem(DEBUG_HEARTBEAT_STORAGE_KEY) === '1') {
    setInterval(function () {
      console.log('=== JS HEARTBEAT === ' + new Date().toISOString());
    }, 10000);
  }
});

// OAuth 2.0 Configuration for Public Client (PKCE Flow)
var OAUTH_CONFIG = {
  clientId: 'fd6f938f-3758-4752-9a2e-37842d63cce0',
  tenantId: 'common',
  redirectUri: 'https://afwolfe.github.io/patch/',
  scope: 'https://graph.microsoft.com/Mail.Send offline_access',
  responseType: 'code',
  responseMode: 'query'
};
// Hosted configuration page URL (typically a GitHub Pages URL).
// This page should handle OAuth and return settings via pebblejs://close#<json>
var CONFIG_PAGE_URL = OAUTH_CONFIG.redirectUri;

/**
 * @param {string|undefined} clientId
 * @returns {string}
 */
function normalizeClientId(clientId) {
  var v = String(clientId || '').trim();
  if (!v || v === OAUTH_CONFIG.clientId || /^YOUR_/i.test(v)) {
    return OAUTH_CONFIG.clientId;
  }

  var guidPattern =
    /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
  return guidPattern.test(v) ? v : OAUTH_CONFIG.clientId;
}

/**
 * @param {string|undefined} tenantId
 * @returns {string}
 */
function normalizeTenantId(tenantId) {
  var v = String(tenantId || '').trim();
  if (!v || /^YOUR_/i.test(v)) {
    return OAUTH_CONFIG.tenantId;
  }

  return v;
}

// Microsoft's token response lists granted scopes without offline_access. If that
// list is reused as the request scope, later refreshes and re-sign-ins stop asking
// for offline_access and the refresh token can be lost, so never request it as-is.
/**
 * @param {string|undefined} scope
 * @returns {string}
 */
function normalizeScope(scope) {
  var v = String(scope || '').trim();
  if (!/(^|\s)offline_access(\s|$)/i.test(v) || !/mail\.send/i.test(v)) {
    return OAUTH_CONFIG.scope;
  }

  return v;
}

/**
 * @param {string} code
 * @param {string} message
 * @param {Partial<TokenError>} [details]
 * @returns {TokenError}
 */
function createTokenError(code, message, details) {
  var err = /** @type {TokenError} */ (details || {});
  err.code = code;
  err.message = message;
  err.retryable = Boolean(err.retryable);
  err.requiresReauth = Boolean(err.requiresReauth);
  return err;
}

/**
 * @param {TokenError|string|null|undefined} error
 * @returns {string}
 */
function getTokenErrorMessage(error) {
  if (!error) {
    return 'Authentication failed - please sign in again';
  }

  if (typeof error === 'string') {
    return error;
  }

  if (error.requiresReauth) {
    return error.message || 'Session expired - open settings and sign in again';
  }

  if (error.retryable) {
    return error.message || 'Temporary authentication issue. Please try again.';
  }

  return error.message || 'Authentication failed - please sign in again';
}

/**
 * @param {Partial<Settings>|null|undefined} settings
 * @returns {AuthConfig}
 */
function getAuthConfig(settings) {
  var graph =
    (settings && settings.graph) || /** @type {Partial<GraphSettings>} */ ({});
  var rawClientId = String(graph.clientId || '').trim();
  var normalizedClientId = normalizeClientId(rawClientId);
  var customClientProvided =
    Boolean(rawClientId) && rawClientId !== OAUTH_CONFIG.clientId;
  var invalidStoredCustomClient =
    customClientProvided &&
    rawClientId.toLowerCase() !== normalizedClientId.toLowerCase();

  return {
    clientId: normalizedClientId,
    tenantId: normalizeTenantId(graph.tenantId),
    redirectUri: String(graph.redirectUri || OAUTH_CONFIG.redirectUri),
    scope: normalizeScope(graph.scope),
    hasInvalidClientId: invalidStoredCustomClient
  };
}

/**
 * @param {XMLHttpRequest} xhr
 */
function setTokenRequestHeaders(xhr) {
  xhr.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded');
}

/**
 * @param {TokenCallback} callback
 */
function queueRefreshWaiter(callback) {
  s_refreshWaiters.push(callback);
}

/**
 * @param {TokenError|null} error
 * @param {string|null|undefined} accessToken
 */
function flushRefreshWaiters(error, accessToken) {
  var waiters = s_refreshWaiters.slice();
  s_refreshWaiters = [];
  s_refreshInFlight = false;

  for (var i = 0; i < waiters.length; i++) {
    try {
      waiters[i](error, accessToken);
    } catch (e) {
      console.log('Refresh waiter callback failed: ' + e);
    }
  }
}

var REAUTH_ERROR_CODES = [
  'invalid_grant',
  'interaction_required',
  'login_required',
  'invalid_client',
  'unauthorized_client',
  'consent_required'
];
var RETRYABLE_ERROR_CODES = [
  'temporarily_unavailable',
  'server_error',
  'timeout'
];
var SPA_RESTRICTION_MARKERS = [
  'aadsts9002326',
  'aadsts90023',
  'single-page application',
  'cross-origin requests',
  'cross-origin token redemption'
];

/**
 * @param {string|null} responseText
 * @returns {{errorCode: string, errorDescription: string}}
 */
function parseOAuthErrorBody(responseText) {
  var parsed = null;
  if (responseText) {
    try {
      parsed = JSON.parse(responseText);
    } catch (e) {
      parsed = null;
    }
  }

  if (!parsed) {
    return { errorCode: '', errorDescription: '' };
  }

  return {
    errorCode: String(parsed.error || '').toLowerCase(),
    errorDescription: String(parsed.error_description || '')
  };
}

/**
 * @param {string} errorCode
 * @param {string} normalizedDescription
 * @returns {boolean}
 */
function isSpaRestrictionError(errorCode, normalizedDescription) {
  if (errorCode !== 'invalid_request') {
    return false;
  }

  for (var i = 0; i < SPA_RESTRICTION_MARKERS.length; i++) {
    if (normalizedDescription.indexOf(SPA_RESTRICTION_MARKERS[i]) !== -1) {
      return true;
    }
  }

  return false;
}

/**
 * @param {number} status
 * @param {string} errorCode
 * @returns {boolean}
 */
function isRetryableTokenFailure(status, errorCode) {
  return (
    status === 0 ||
    status === 408 ||
    status === 429 ||
    status >= 500 ||
    RETRYABLE_ERROR_CODES.indexOf(errorCode) !== -1
  );
}

/**
 * @param {number} status
 * @param {string} errorCode
 * @param {string} normalizedDescription
 * @param {boolean} isSpaRestriction
 * @returns {boolean}
 */
function requiresReauthForTokenFailure(
  status,
  errorCode,
  normalizedDescription,
  isSpaRestriction
) {
  return (
    status === 401 ||
    status === 403 ||
    REAUTH_ERROR_CODES.indexOf(errorCode) !== -1 ||
    isSpaRestriction ||
    (status === 400 && normalizedDescription.indexOf('invalid_grant') !== -1)
  );
}

/**
 * @param {TokenFailureOptions} opts
 * @param {boolean} isSpaRestriction
 * @returns {string}
 */
function resolveReauthMessage(opts, isSpaRestriction) {
  if (isSpaRestriction) {
    return (
      opts.spaRestrictionMessage ||
      'Sign-in blocked by Entra app type - configure the app as Web/native (not SPA-only) and sign in again'
    );
  }

  return (
    opts.reauthMessage || 'Session expired - open settings and sign in again'
  );
}

/**
 * @param {number} status
 * @param {string|null} responseText
 * @param {TokenFailureOptions} [options]
 * @returns {TokenError}
 */
function parseTokenEndpointFailure(status, responseText, options) {
  var opts = options || {};
  var body = parseOAuthErrorBody(responseText);
  var errorCode = body.errorCode;
  var errorDescription = body.errorDescription;
  var normalizedDescription = errorDescription.toLowerCase();
  var isSpaRestriction = isSpaRestrictionError(
    errorCode,
    normalizedDescription
  );
  var responseTextValue = responseText || '';

  if (
    requiresReauthForTokenFailure(
      status,
      errorCode,
      normalizedDescription,
      isSpaRestriction
    )
  ) {
    return createTokenError(
      'reauth_required',
      resolveReauthMessage(opts, isSpaRestriction),
      {
        status: status,
        errorCode: errorCode,
        errorDescription: errorDescription,
        isSpaRestriction: isSpaRestriction,
        responseText: responseTextValue,
        requiresReauth: true
      }
    );
  }

  if (isRetryableTokenFailure(status, errorCode)) {
    return createTokenError(
      opts.retryCode || 'token_retryable',
      opts.retryMessage ||
        'Temporary network/auth service issue while requesting token',
      {
        status: status,
        errorCode: errorCode,
        errorDescription: errorDescription,
        responseText: responseTextValue,
        retryable: true
      }
    );
  }

  return createTokenError(
    opts.failureCode || 'token_failed',
    (opts.failureMessagePrefix || 'Token request failed') +
      ' (HTTP ' +
      status +
      ')',
    {
      status: status,
      errorCode: errorCode,
      errorDescription: errorDescription,
      responseText: responseTextValue
    }
  );
}

/**
 * @param {number} status
 * @param {string|null} responseText
 * @returns {TokenError}
 */
function parseRefreshFailure(status, responseText) {
  return parseTokenEndpointFailure(status, responseText, {
    reauthMessage: 'Session expired - open settings and sign in again',
    spaRestrictionMessage:
      'Token refresh blocked by Entra app type - configure the app as Web/native (not SPA-only) and sign in again',
    retryCode: 'refresh_retryable',
    retryMessage:
      'Temporary network/auth service issue while refreshing sign-in',
    failureCode: 'refresh_failed',
    failureMessagePrefix: 'Token refresh failed'
  });
}

/**
 * @param {number} status
 * @param {string|null} responseText
 * @returns {TokenError}
 */
function parseCodeRedeemFailure(status, responseText) {
  return parseTokenEndpointFailure(status, responseText, {
    reauthMessage:
      'Sign-in could not be completed - open settings and sign in again',
    spaRestrictionMessage:
      'Sign-in blocked by Entra app type - configure the app as Web/native (not SPA-only) and sign in again',
    retryCode: 'redeem_retryable',
    retryMessage:
      'Temporary network/auth service issue while completing sign-in',
    failureCode: 'redeem_failed',
    failureMessagePrefix: 'Authorization code redemption failed'
  });
}

// The last sign-in/refresh failure, shown on the config page so users can see
// Microsoft's actual error without capturing phone logs.
var LAST_AUTH_ERROR_STORAGE_KEY = 'patch_last_auth_error';

/**
 * @param {any} error
 * @returns {string}
 */
function describeAuthError(error) {
  if (!error) {
    return '';
  }

  var code = String(error.errorCode || error.code || 'error');
  var description = String(error.errorDescription || error.message || '');
  var aadsts = description.match(/AADSTS\d+/);
  // Microsoft descriptions end with trace/correlation IDs; keep the readable part.
  var firstLine = description.split(/\r?\n|Trace ID:/)[0].trim();
  if (firstLine.length > 200) {
    firstLine = firstLine.slice(0, 200) + '...';
  }

  var status = error.status ? ' (HTTP ' + error.status + ')' : '';
  return (
    code +
    status +
    (aadsts && firstLine.indexOf(aadsts[0]) === -1 ? ' ' + aadsts[0] : '') +
    (firstLine ? ': ' + firstLine : '')
  );
}

/**
 * @param {any} error
 */
function rememberAuthError(error) {
  try {
    if (error) {
      localStorage.setItem(
        LAST_AUTH_ERROR_STORAGE_KEY,
        describeAuthError(error)
      );
    } else {
      localStorage.removeItem(LAST_AUTH_ERROR_STORAGE_KEY);
    }
  } catch (e) {
    console.log('Unable to store last auth error: ' + e);
  }
}

function getLastAuthError() {
  try {
    return String(localStorage.getItem(LAST_AUTH_ERROR_STORAGE_KEY) || '');
  } catch (e) {
    return '';
  }
}

/**
 * @param {number} attemptNumber
 * @returns {number}
 */
function getRefreshRetryDelayMs(attemptNumber) {
  return TOKEN_REFRESH_BASE_RETRY_MS * Math.pow(2, attemptNumber - 1);
}

/**
 * @param {Partial<Settings>|null|undefined} settings
 * @param {AuthConfig} authConfig
 * @returns {object}
 */
function buildConfigPageSettingsPayload(settings, authConfig) {
  var source = settings || {};
  return {
    contacts: normalizeContacts(source.contacts),
    cannedMessages: normalizeCannedMessages(source.cannedMessages),
    graph: {
      clientId: authConfig.clientId,
      tenantId: authConfig.tenantId,
      redirectUri: authConfig.redirectUri,
      scope: authConfig.scope
    },
    targetEmail: String(source.targetEmail || ''),
    quitAfterSend: Boolean(source.quitAfterSend),
    allLowercase: Boolean(source.allLowercase),
    removeTrailingPeriod: Boolean(source.removeTrailingPeriod)
  };
}

/**
 * @param {Partial<Settings>|null|undefined} settings
 * @param {AuthConfig} authConfig
 * @param {{authState?: number, autoPersist?: boolean}} [options]
 * @returns {string}
 */
function buildConfigPageUrl(settings, authConfig, options) {
  var opts = options || {};
  var authState =
    typeof opts.authState === 'number'
      ? opts.authState
      : getAuthState(settings);
  var autoPersist =
    typeof opts.autoPersist === 'undefined'
      ? authState === AUTH_STATE_REAUTH_REQUIRED
      : Boolean(opts.autoPersist);
  var payload = buildConfigPageSettingsPayload(settings, authConfig);

  var sep = CONFIG_PAGE_URL.indexOf('?') === -1 ? '?' : '&';
  var parts = [
    't=' + Date.now(),
    'settings=' + encodeURIComponent(JSON.stringify(payload)),
    'client_id=' + encodeURIComponent(authConfig.clientId),
    'tenant=' + encodeURIComponent(authConfig.tenantId),
    'scope=' + encodeURIComponent(authConfig.scope),
    'auth_state=' + authState,
    'auto_persist=' + (autoPersist ? '1' : '0')
  ];

  var lastAuthError = getLastAuthError();
  if (lastAuthError && authState === AUTH_STATE_REAUTH_REQUIRED) {
    parts.push('auth_error=' + encodeURIComponent(lastAuthError));
  }

  var lastSendError = getLastSendError();
  if (lastSendError) {
    parts.push('send_error=' + encodeURIComponent(lastSendError));
  }

  return CONFIG_PAGE_URL + sep + parts.join('&');
}

/**
 * Returns the first truthy candidate as a string, or the fallback when none is truthy.
 * @param {unknown[]} candidates
 * @param {string} fallback
 * @returns {string}
 */
function firstTruthyAsString(candidates, fallback) {
  for (var i = 0; i < candidates.length; i++) {
    if (candidates[i]) {
      return String(candidates[i]);
    }
  }
  return fallback;
}

/**
 * @param {TokenData} tokenData
 * @param {Partial<GraphSettings>} sourceGraph
 * @param {Partial<AuthConfig>} cfg
 * @param {number} expiresIn
 * @param {number} expiresAt
 * @returns {GraphSettings}
 */
function buildGraphFromTokenData(
  tokenData,
  sourceGraph,
  cfg,
  expiresIn,
  expiresAt
) {
  return {
    accessToken: firstTruthyAsString(
      [tokenData.accessToken, sourceGraph.accessToken],
      ''
    ),
    refreshToken: firstTruthyAsString(
      [tokenData.refreshToken, sourceGraph.refreshToken],
      ''
    ),
    expiresIn: expiresIn,
    tokenType: firstTruthyAsString(
      [tokenData.tokenType, sourceGraph.tokenType],
      'Bearer'
    ),
    scope: normalizeScope(cfg.scope || sourceGraph.scope),
    clientId: firstTruthyAsString(
      [
        tokenData.clientId,
        cfg.clientId,
        sourceGraph.clientId,
        OAUTH_CONFIG.clientId
      ],
      ''
    ),
    tenantId: firstTruthyAsString(
      [
        tokenData.tenantId,
        cfg.tenantId,
        sourceGraph.tenantId,
        OAUTH_CONFIG.tenantId
      ],
      ''
    ),
    redirectUri: firstTruthyAsString(
      [
        tokenData.redirectUri,
        cfg.redirectUri,
        sourceGraph.redirectUri,
        OAUTH_CONFIG.redirectUri
      ],
      ''
    ),
    expiresAt: expiresAt
  };
}

/**
 * @param {Settings|null} settings
 * @param {TokenData} tokenData
 * @param {Partial<AuthConfig>} [authConfig]
 * @returns {Settings}
 */
function applyTokenDataToSettings(settings, tokenData, authConfig) {
  var sourceSettings = settings || getSettings();
  var sourceGraph =
    sourceSettings.graph || /** @type {Partial<GraphSettings>} */ ({});
  var cfg = authConfig || {};
  var expiresIn = Number(tokenData.expiresIn || sourceGraph.expiresIn || 0);
  var expiresAt = Number(tokenData.expiresAt || 0);

  if (!expiresAt) {
    expiresAt = Date.now() + (expiresIn || 3600) * 1000;
  }

  sourceSettings.graph = buildGraphFromTokenData(
    tokenData,
    sourceGraph,
    cfg,
    expiresIn,
    expiresAt
  );

  return sourceSettings;
}

// Refresh access token using refresh token
/**
 * @param {AuthConfig} authConfig
 * @param {string} refreshToken
 * @param {TokenDataCallback} callback
 */
function refreshAccessToken(authConfig, refreshToken, callback) {
  console.log('Refreshing access token...');
  console.log(
    'Refresh context: client=' +
      authConfig.clientId +
      ', tenant=' +
      authConfig.tenantId
  );

  var tokenUrl =
    'https://login.microsoftonline.com/' +
    authConfig.tenantId +
    '/oauth2/v2.0/token';
  var body = [
    'client_id=' + encodeURIComponent(authConfig.clientId),
    'scope=' + encodeURIComponent(authConfig.scope),
    'refresh_token=' + encodeURIComponent(refreshToken),
    'grant_type=refresh_token'
  ].join('&');

  var xhr = new XMLHttpRequest();
  var completed = false;

  /**
   * @param {TokenError|null} error
   * @param {TokenData|null} [tokenData]
   */
  function finish(error, tokenData) {
    if (completed) {
      return;
    }

    completed = true;
    callback(error, tokenData);
  }

  xhr.open('POST', tokenUrl);
  xhr.timeout = TOKEN_REFRESH_TIMEOUT_MS;
  setTokenRequestHeaders(xhr);

  xhr.onreadystatechange = function () {
    if (xhr.readyState !== 4) {
      return;
    }

    console.log('Token refresh response status: ' + xhr.status);

    if (xhr.status === 200) {
      try {
        var response = JSON.parse(xhr.responseText);

        if (!response.access_token) {
          finish(
            createTokenError(
              'refresh_parse',
              'Failed to parse refresh response',
              {
                responseText: xhr.responseText
              }
            )
          );
          return;
        }

        var newRefreshToken = response.refresh_token || '';
        if (!newRefreshToken) {
          console.log(
            'WARNING: Refresh response did not include a new refresh_token. This may indicate the Entra app is configured as SPA (limited refresh token lifetime).'
          );
        }

        console.log(
          'Token refresh successful. New expires_in=' +
            (response.expires_in || 'unset') +
            ', refresh_token_rotated=' +
            Boolean(newRefreshToken)
        );
        finish(null, {
          accessToken: response.access_token,
          refreshToken: newRefreshToken || refreshToken,
          expiresIn: response.expires_in || 3600,
          tokenType: response.token_type,
          scope: authConfig.scope,
          clientId: authConfig.clientId,
          tenantId: authConfig.tenantId,
          redirectUri: authConfig.redirectUri,
          expiresAt: Date.now() + (response.expires_in || 3600) * 1000
        });
      } catch (e) {
        console.log('Error parsing refresh response: ' + e);
        finish(
          createTokenError(
            'refresh_parse',
            'Failed to parse refresh response',
            {
              responseText: xhr.responseText
            }
          )
        );
      }
    } else {
      console.log('Token refresh failed body: ' + xhr.responseText);
      finish(parseRefreshFailure(xhr.status, xhr.responseText));
    }
  };

  xhr.onerror = function () {
    console.log('Token refresh network error');
    finish(
      createTokenError(
        'refresh_network',
        'Temporary network/auth service issue while refreshing sign-in',
        {
          retryable: true,
          status: 0
        }
      )
    );
  };

  xhr.ontimeout = function () {
    console.log('Token refresh request timed out');
    finish(
      createTokenError(
        'refresh_timeout',
        'Temporary network/auth service issue while refreshing sign-in',
        {
          retryable: true,
          status: 0
        }
      )
    );
  };

  xhr.send(body);
}

/**
 * @param {AuthConfig} authConfig
 * @param {string} refreshToken
 * @param {TokenDataCallback} callback
 */
function refreshAccessTokenWithRetry(authConfig, refreshToken, callback) {
  /**
   * @param {number} attemptNumber
   */
  function runAttempt(attemptNumber) {
    console.log(
      'Token refresh attempt ' +
        attemptNumber +
        ' of ' +
        TOKEN_REFRESH_MAX_ATTEMPTS
    );

    refreshAccessToken(authConfig, refreshToken, function (error, tokens) {
      if (!error) {
        callback(null, tokens);
        return;
      }

      var shouldRetry =
        error.retryable && attemptNumber < TOKEN_REFRESH_MAX_ATTEMPTS;
      if (!shouldRetry) {
        callback(error);
        return;
      }

      var delayMs = getRefreshRetryDelayMs(attemptNumber);
      console.log(
        'Retryable refresh failure (' +
          error.code +
          '), retrying in ' +
          delayMs +
          'ms'
      );
      setTimeout(function () {
        runAttempt(attemptNumber + 1);
      }, delayMs);
    });
  }

  runAttempt(1);
}

/**
 * @param {GraphAuthPayload} authPayload
 * @param {TokenDataCallback} callback
 */
function redeemAuthorizationCode(authPayload, callback) {
  console.log('Redeeming authorization code in PKJS runtime...');
  console.log(
    'Redeem context: client=' +
      authPayload.clientId +
      ', tenant=' +
      authPayload.tenantId
  );

  var tokenUrl =
    'https://login.microsoftonline.com/' +
    authPayload.tenantId +
    '/oauth2/v2.0/token';
  var body = [
    'client_id=' + encodeURIComponent(authPayload.clientId),
    'scope=' + encodeURIComponent(authPayload.scope),
    'code=' + encodeURIComponent(authPayload.code),
    'redirect_uri=' + encodeURIComponent(authPayload.redirectUri),
    'grant_type=authorization_code',
    'code_verifier=' + encodeURIComponent(authPayload.codeVerifier)
  ].join('&');

  var xhr = new XMLHttpRequest();
  var completed = false;

  /**
   * @param {TokenError|null} error
   * @param {TokenData|null} [tokenData]
   */
  function finish(error, tokenData) {
    if (completed) {
      return;
    }

    completed = true;
    callback(error, tokenData);
  }

  xhr.open('POST', tokenUrl);
  xhr.timeout = TOKEN_REFRESH_TIMEOUT_MS;
  setTokenRequestHeaders(xhr);

  xhr.onreadystatechange = function () {
    if (xhr.readyState !== 4) {
      return;
    }

    console.log('Authorization code redemption response status: ' + xhr.status);

    if (xhr.status === 200) {
      try {
        var response = JSON.parse(xhr.responseText);

        if (!response.access_token) {
          finish(
            createTokenError(
              'redeem_parse',
              'Failed to parse sign-in response',
              {
                responseText: xhr.responseText
              }
            )
          );
          return;
        }

        finish(null, {
          accessToken: response.access_token,
          refreshToken: response.refresh_token || '',
          expiresIn: response.expires_in || 3600,
          tokenType: response.token_type,
          scope: authPayload.scope,
          clientId: authPayload.clientId,
          tenantId: authPayload.tenantId,
          redirectUri: authPayload.redirectUri,
          expiresAt: Date.now() + (response.expires_in || 3600) * 1000
        });
      } catch (e) {
        console.log('Error parsing code redemption response: ' + e);
        finish(
          createTokenError('redeem_parse', 'Failed to parse sign-in response', {
            responseText: xhr.responseText
          })
        );
      }
    } else {
      console.log(
        'Authorization code redemption failed body: ' + xhr.responseText
      );
      finish(parseCodeRedeemFailure(xhr.status, xhr.responseText));
    }
  };

  xhr.onerror = function () {
    console.log('Authorization code redemption network error');
    finish(
      createTokenError(
        'redeem_network',
        'Temporary network/auth service issue while completing sign-in',
        {
          retryable: true,
          status: 0
        }
      )
    );
  };

  xhr.ontimeout = function () {
    console.log('Authorization code redemption timed out');
    finish(
      createTokenError(
        'redeem_timeout',
        'Temporary network/auth service issue while completing sign-in',
        {
          retryable: true,
          status: 0
        }
      )
    );
  };

  xhr.send(body);
}

/**
 * @param {GraphAuthPayload} authPayload
 * @param {TokenDataCallback} callback
 */
function redeemAuthorizationCodeWithRetry(authPayload, callback) {
  /**
   * @param {number} attemptNumber
   */
  function runAttempt(attemptNumber) {
    console.log(
      'Authorization code redemption attempt ' +
        attemptNumber +
        ' of ' +
        TOKEN_REFRESH_MAX_ATTEMPTS
    );

    redeemAuthorizationCode(authPayload, function (error, tokens) {
      if (!error) {
        callback(null, tokens);
        return;
      }

      var shouldRetry =
        error.retryable && attemptNumber < TOKEN_REFRESH_MAX_ATTEMPTS;
      if (!shouldRetry) {
        callback(error);
        return;
      }

      var delayMs = getRefreshRetryDelayMs(attemptNumber);
      console.log(
        'Retryable redemption failure (' +
          error.code +
          '), retrying in ' +
          delayMs +
          'ms'
      );
      setTimeout(function () {
        runAttempt(attemptNumber + 1);
      }, delayMs);
    });
  }

  runAttempt(1);
}

// Check if token needs refresh and refresh if necessary
/**
 * @param {Partial<GraphSettings>} graph
 * @param {AuthConfig} authConfig
 * @returns {TokenError|null}
 */
function getPreRefreshTokenError(graph, authConfig) {
  if (!graph.accessToken && !graph.refreshToken) {
    return createTokenError(
      'missing_access_token',
      'Not signed in - open settings and sign in again',
      {
        requiresReauth: true
      }
    );
  }

  if (authConfig.hasInvalidClientId) {
    return createTokenError(
      'invalid_client_config',
      'Saved custom Client ID is invalid - open settings and sign in again',
      {
        requiresReauth: true
      }
    );
  }

  return null;
}

/**
 * @param {number} newExpiresAt
 */
function warnIfRefreshedTokenExpiresSoon(newExpiresAt) {
  // Five minutes from now is the earliest expiry that counts as healthy.
  var minAcceptableExpiry = Date.now() + 5 * 60 * 1000;
  if (newExpiresAt && newExpiresAt < minAcceptableExpiry) {
    console.log(
      'WARNING: Refreshed token expires too soon (' +
        Math.round((newExpiresAt - Date.now()) / 1000) +
        's). Possible Entra app configuration issue.'
    );
  }
}

/**
 * @param {AuthConfig} authConfig
 * @param {TokenError|null} error
 * @param {TokenData|null} [tokens]
 */
function handleTokenRefreshComplete(authConfig, error, tokens) {
  if (error) {
    console.log('Token refresh failed in PKJS: ' + JSON.stringify(error));
    if (error.errorCode === 'invalid_grant') {
      // The refresh token is dead (revoked, expired or password changed). Keeping it only
      // produces the same failure on every send, so drop the tokens and ask for sign-in.
      var deadSettings = getSettings();
      if (deadSettings.graph) {
        clearGraphTokens(deadSettings.graph);
        setSettings(deadSettings);
      }
      rememberAuthError({
        errorCode: 'invalid_grant',
        status: error.status,
        errorDescription:
          'Sign in again. ' + String(error.errorDescription || '')
      });
    } else if (error.requiresReauth) {
      rememberAuthError(error);
    }
    if (error.requiresReauth) {
      sendAuthStateToWatch(AUTH_STATE_REAUTH_REQUIRED);
    }
    flushRefreshWaiters(error, null);
    return;
  }

  var refreshed = /** @type {TokenData} */ (tokens);
  warnIfRefreshedTokenExpiresSoon(refreshed.expiresAt || 0);

  var latestSettings = getSettings();
  var mergedSettings = applyTokenDataToSettings(
    latestSettings,
    refreshed,
    authConfig
  );
  setSettings(mergedSettings);
  rememberAuthError(null);

  sendAuthStateToWatch(AUTH_STATE_OK);
  flushRefreshWaiters(null, refreshed.accessToken);
}

/**
 * @param {TokenCallback} callback
 * @param {{forceRefresh?: boolean}} [options]
 */
function ensureValidToken(callback, options) {
  var opts = options || {};
  var settings = getSettings();
  var authConfig = getAuthConfig(settings);
  var graph = settings.graph || /** @type {Partial<GraphSettings>} */ ({});

  var preRefreshError = getPreRefreshTokenError(graph, authConfig);
  if (preRefreshError) {
    callback(preRefreshError);
    return;
  }

  // Check if token is expired or will expire soon.
  var now = Date.now();
  var expiresAt = graph.expiresAt || 0;
  var shouldRefresh =
    Boolean(opts.forceRefresh) ||
    !graph.accessToken ||
    !expiresAt ||
    now + TOKEN_REFRESH_BUFFER_MS >= expiresAt;

  if (!shouldRefresh) {
    console.log(
      'Token is still valid. Expires in ' +
        Math.round((expiresAt - now) / 1000) +
        's'
    );
    sendAuthStateToWatch(AUTH_STATE_OK);
    callback(null, graph.accessToken);
    return;
  }

  console.log(
    'Token refresh needed. now=' +
      now +
      ', expiresAt=' +
      expiresAt +
      ', bufferMs=' +
      TOKEN_REFRESH_BUFFER_MS
  );

  if (!graph.refreshToken) {
    callback(
      createTokenError(
        'missing_refresh_token',
        'Session expired - open settings and sign in again',
        {
          requiresReauth: true
        }
      )
    );
    return;
  }

  if (s_refreshInFlight) {
    console.log(
      'A token refresh is already in progress; joining existing refresh'
    );
    queueRefreshWaiter(callback);
    return;
  }

  console.log('Refreshing token directly in PKJS runtime');
  s_refreshInFlight = true;
  queueRefreshWaiter(callback);

  refreshAccessTokenWithRetry(
    authConfig,
    graph.refreshToken,
    function (error, tokens) {
      handleTokenRefreshComplete(authConfig, error, tokens);
    }
  );
}

// Hosted configuration page approach (GitHub Pages, custom domain, etc.)
Pebble.addEventListener('showConfiguration', function () {
  console.log('showConfiguration fired - opening hosted config page');
  var settings = getSettings();
  var authConfig = getAuthConfig(settings);
  var authState = getAuthState(settings);
  var configURL = buildConfigPageUrl(settings, authConfig, {
    authState: authState
  });

  console.log('Opening config URL (query redacted)');
  Pebble.openURL(configURL);
});

/**
 * @param {unknown} value
 * @returns {string}
 */
function trimmedString(value) {
  return String(value || '').trim();
}

/**
 * @param {Partial<GraphAuthPayload>} payload
 * @param {Partial<GraphSettings>} sourceGraph
 * @returns {{clientId: string, tenantId: string, scope: string}}
 */
function resolveGraphAuthIdentity(payload, sourceGraph) {
  return {
    clientId: normalizeClientId(payload.clientId || sourceGraph.clientId),
    tenantId: normalizeTenantId(payload.tenantId || sourceGraph.tenantId),
    scope: normalizeScope(payload.scope || sourceGraph.scope)
  };
}

/**
 * @param {(Partial<Settings> & {graphAuth?: Partial<GraphAuthPayload>})|null|undefined} settings
 * @returns {GraphAuthPayload|null}
 */
function extractGraphAuthPayloadFromSettings(settings) {
  var payload = settings && settings.graphAuth;
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  var sourceGraph =
    (settings && settings.graph) || /** @type {Partial<GraphSettings>} */ ({});
  var code = trimmedString(payload.code);
  var codeVerifier = trimmedString(payload.codeVerifier);
  var redirectUri = trimmedString(payload.redirectUri);

  if (!code || !codeVerifier || !redirectUri) {
    return null;
  }

  var identity = resolveGraphAuthIdentity(payload, sourceGraph);
  return {
    code: code,
    codeVerifier: codeVerifier,
    redirectUri: redirectUri,
    state: String(payload.state || ''),
    clientId: identity.clientId,
    tenantId: identity.tenantId,
    scope: identity.scope
  };
}

/**
 * @param {Partial<GraphSettings>} incomingGraph
 * @param {Partial<GraphSettings>} existingGraph
 * @returns {{clientId: string, tenantId: string, redirectUri: string, scope: string}}
 */
function resolveNextAuthConfig(incomingGraph, existingGraph) {
  return {
    clientId: normalizeClientId(
      incomingGraph.clientId || existingGraph.clientId
    ),
    tenantId: normalizeTenantId(
      incomingGraph.tenantId || existingGraph.tenantId
    ),
    redirectUri: String(
      incomingGraph.redirectUri ||
        existingGraph.redirectUri ||
        OAUTH_CONFIG.redirectUri
    ),
    scope: normalizeScope(incomingGraph.scope || existingGraph.scope)
  };
}

/**
 * @param {{clientId: string, tenantId: string, scope: string}} nextConfig
 * @param {Partial<GraphSettings>} existingGraph
 * @returns {boolean}
 */
function hasAuthConfigChanged(nextConfig, existingGraph) {
  var existingClientId = normalizeClientId(
    existingGraph.clientId || OAUTH_CONFIG.clientId
  );
  var existingTenantId = normalizeTenantId(
    existingGraph.tenantId || OAUTH_CONFIG.tenantId
  );
  var existingScope = normalizeScope(existingGraph.scope);

  return (
    nextConfig.clientId !== existingClientId ||
    nextConfig.tenantId !== existingTenantId ||
    nextConfig.scope !== existingScope
  );
}

/**
 * @param {GraphSettings} graph
 */
function clearGraphTokens(graph) {
  graph.accessToken = '';
  graph.refreshToken = '';
  graph.expiresIn = 0;
  graph.tokenType = '';
  graph.expiresAt = 0;
}

/**
 * @param {Partial<Settings>|null|undefined} newSettings
 * @returns {Settings}
 */
function mergePersistedSettingsFromConfigResponse(newSettings) {
  var incoming = newSettings || {};
  var existing = getSettings();
  var existingGraph =
    existing.graph || /** @type {Partial<GraphSettings>} */ ({});
  var incomingGraph =
    incoming.graph || /** @type {Partial<GraphSettings>} */ ({});

  var nextConfig = resolveNextAuthConfig(incomingGraph, existingGraph);
  var authConfigChanged = hasAuthConfigChanged(nextConfig, existingGraph);

  var merged = {
    contacts: normalizeContacts(incoming.contacts),
    cannedMessages: normalizeCannedMessages(
      typeof incoming.cannedMessages === 'undefined'
        ? existing.cannedMessages
        : incoming.cannedMessages
    ),
    graph: normalizeGraphForStorage(existingGraph),
    targetEmail: String(incoming.targetEmail || ''),
    quitAfterSend: Boolean(incoming.quitAfterSend),
    allLowercase: Boolean(incoming.allLowercase),
    removeTrailingPeriod: Boolean(incoming.removeTrailingPeriod)
  };

  merged.graph.clientId = nextConfig.clientId;
  merged.graph.tenantId = nextConfig.tenantId;
  merged.graph.redirectUri = nextConfig.redirectUri;
  merged.graph.scope = nextConfig.scope;

  if (authConfigChanged) {
    clearGraphTokens(merged.graph);
  }

  return merged;
}

// Handle configuration results
Pebble.addEventListener('webviewclosed', function (e) {
  console.log('=== Configuration closed ===');
  console.log('Response received: ' + (e.response ? 'yes' : 'no'));

  /** @type {Settings|null} */
  var parsedSettings = null;
  /** @type {GraphAuthPayload|null} */
  var authPayload = null;

  if (e.response) {
    try {
      var newSettings = JSON.parse(decodeURIComponent(e.response));
      newSettings.quitAfterSend = Boolean(newSettings.quitAfterSend);
      newSettings.allLowercase = Boolean(newSettings.allLowercase);
      newSettings.removeTrailingPeriod = Boolean(
        newSettings.removeTrailingPeriod
      );

      // Phase 2: Handle logout request from config page
      if (newSettings.logout) {
        console.log('Logout requested from config page');
        delete newSettings.logout;
        if (newSettings.graphAuth) {
          delete newSettings.graphAuth;
        }

        var mergedSettings =
          mergePersistedSettingsFromConfigResponse(newSettings);
        // Clear all auth tokens
        mergedSettings.graph.accessToken = '';
        mergedSettings.graph.refreshToken = '';
        mergedSettings.graph.expiresIn = 0;
        mergedSettings.graph.expiresAt = 0;
        mergedSettings.graph.tokenType = '';
        rememberAuthError(null);

        setSettings(mergedSettings);
        sendContactsToWatch();
        sendCannedMessagesToWatch();
        sendAuthStateToWatch(AUTH_STATE_REAUTH_REQUIRED);

        /** @type {AppMessage} */

        var statusMsg = {};
        statusMsg[KEY_STATUS] = 'Signed out';
        Pebble.sendAppMessage(statusMsg);
        return;
      }

      authPayload = extractGraphAuthPayloadFromSettings(newSettings);
      if (newSettings.graphAuth) {
        delete newSettings.graphAuth;
      }

      var persistedSettings =
        mergePersistedSettingsFromConfigResponse(newSettings);
      console.log(
        'New settings summary: ' + getSettingsLogSummary(persistedSettings)
      );
      setSettings(persistedSettings);
      sendContactsToWatch();
      sendCannedMessagesToWatch();
      parsedSettings = persistedSettings;
    } catch (error) {
      console.log('Error parsing config response: ' + error);
    }
  }

  if (!authPayload) {
    return;
  }

  var redeemPayload = authPayload;
  redeemAuthorizationCodeWithRetry(redeemPayload, function (error, tokens) {
    if (error) {
      console.log(
        'Authorization code redemption failed: ' + JSON.stringify(error)
      );

      if (error.requiresReauth) {
        sendAuthStateToWatch(AUTH_STATE_REAUTH_REQUIRED);
      }

      /** @type {AppMessage} */

      var errorMsg = {};
      errorMsg[KEY_ERROR] = getTokenErrorMessage(error);
      Pebble.sendAppMessage(errorMsg);
      return;
    }

    var latestSettings = parsedSettings || getSettings();
    var authConfig = {
      clientId: redeemPayload.clientId,
      tenantId: redeemPayload.tenantId,
      scope: redeemPayload.scope
    };
    var signedInSettings = applyTokenDataToSettings(
      latestSettings,
      /** @type {TokenData} */ (tokens),
      authConfig
    );
    setSettings(signedInSettings);

    sendAuthStateToWatch(AUTH_STATE_OK);

    /** @type {AppMessage} */

    var signInCompleteMsg = {};
    signInCompleteMsg[KEY_STATUS] = 'Sign-in complete';
    Pebble.sendAppMessage(signInCompleteMsg);
  });
});
