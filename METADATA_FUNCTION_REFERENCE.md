# Metadata System - Function Reference

## Core Functions

### 1. initializeSessionMetadata()
**Purpose**: Initialize session tracking on page load

**Called**: Automatically in bootstrap function
**Returns**: void (sets global `sessionMetadata` object)

**Initializes**:
```javascript
sessionMetadata = {
  sessionId: "session_1717077135000_7k9m2n3p",
  sessionStart: "2026-05-30T14:32:15.000Z",
  browserInfo: { /* ... */ },
  deviceFingerprint: "a1b2c3d4e5f6g7h8",
  requestCount: 0,
  failedAttempts: 0,
  suspiciousIndicators: [],
  recaptchaScores: [],
  otpRequests: []
}
```

---

### 2. generateSessionId()
**Purpose**: Create unique identifier per user session

**Called**: By `initializeSessionMetadata()`
**Returns**: String (unique session ID)

**Format**: `"session_" + timestamp + "_" + random`
**Example**: `"session_1717077135000_7k9m2n3p"`

---

### 3. collectBrowserInfo()
**Purpose**: Gather browser and device information

**Called**: By `initializeSessionMetadata()`
**Returns**: Object

**Collects**:
```javascript
{
  userAgent: navigator.userAgent,
  language: navigator.language,
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  screenResolution: `${screen.width}x${screen.height}`,
  colorDepth: screen.colorDepth,
  pixelDepth: screen.pixelDepth,
  platform: navigator.platform,
  hardwareConcurrency: navigator.hardwareConcurrency,
  deviceMemory: navigator.deviceMemory,
  plugins: navigator.plugins.length,
  cookiesEnabled: navigator.cookieEnabled,
  onLine: navigator.onLine,
  doNotTrack: navigator.doNotTrack,
  timestamp: new Date().toISOString()
}
```

---

### 4. generateDeviceFingerprint()
**Purpose**: Create unique hash of device characteristics

**Called**: By `initializeSessionMetadata()`
**Returns**: String (16-character hex)

**Based on**:
- User Agent
- Language
- Timezone
- Screen Resolution
- Platform
- Hardware Concurrency

**Example Output**: `"a1b2c3d4e5f6g7h8"`

---

### 5. assessUserRisk(recaptchaScore, otpCount)
**Purpose**: Calculate risk score and level

**Parameters**:
- `recaptchaScore`: Number (0.0-1.0) or null
- `otpCount`: Number (count of OTP requests)

**Returns**: Object
```javascript
{
  riskScore: 65,              // 0-100
  riskLevel: "high",          // low|medium|high|critical
  indicators: [               // Array of risk flags
    "very_low_recaptcha_score",
    "moderate_otp_request_count"
  ],
  timestamp: "2026-05-30T14:32:15.000Z"
}
```

**Scoring Rules**:
```
reCAPTCHA Analysis:
  score < 0.3:     +40 points
  score 0.3-0.5:   +25 points
  score 0.5-0.7:   +10 points

OTP Analysis:
  count >= 8:      +20 points
  count >= 5:      +10 points

Session Behavior:
  failedAttempts >= 3:    +15 points
  cookiesEnabled false:   +10 points
  doNotTrack == '1':      +5 points

Risk Level Mapping:
  score >= 50:     critical
  score >= 35:     high
  score >= 20:     medium
  score < 20:      low
```

---

### 6. createBlockMetadata(recaptchaScore, otpCount, riskAssessment, blockReason)
**Purpose**: Create comprehensive metadata for blocked IP

**Parameters**:
- `recaptchaScore`: Number or null
- `otpCount`: Number
- `riskAssessment`: Object from `assessUserRisk()`
- `blockReason`: String (human-readable reason)

**Returns**: Object (JSONB-ready metadata)

**Output Structure**:
```javascript
{
  blockedAt: "2026-05-30T14:32:15.000Z",
  blockReason: "Suspicious reCAPTCHA score (0.28) detected - Risk: high",
  blockType: "suspicious_bot",  // suspicious_bot|rate_limit_exceeded|security_violation
  recaptchaScore: 0.28 || null,
  otpRequestCount: 3,
  riskAssessment: { /* risk object */ },
  browserFingerprint: "a1b2c3d4e5f6g7h8",
  sessionId: "session_1717077135000_7k9m2n3p",
  browserInfo: {
    userAgent: "...",
    timezone: "Asia/Kolkata",
    language: "en-US",
    screenResolution: "1920x1080"
  },
  suspiciousIndicators: ["very_low_recaptcha_score"],
  attemptHistory: {
    totalAttempts: 5,
    failedAttempts: 2,
    otpRequests: 3
  },
  geo: {
    country: "IN",
    timestamp: "2026-05-30T14:32:15.000Z"
  }
}
```

---

### 7. identifyBlockType(blockReason)
**Purpose**: Categorize the reason for blocking

**Parameters**:
- `blockReason`: String

**Returns**: String

**Logic**:
```javascript
if (reason.includes('reCAPTCHA')) return 'suspicious_bot'
if (reason.includes('OTP abuse')) return 'rate_limit_exceeded'
return 'security_violation'
```

**Possible Values**:
- `"suspicious_bot"` - Low reCAPTCHA score
- `"rate_limit_exceeded"` - Too many OTP requests
- `"security_violation"` - Other security issues

---

### 8. blockIpWithMetadata(ip, reason, riskAssessment, recaptchaScore, otpCount, durationMs)
**Purpose**: Block IP address and store comprehensive metadata

**Parameters**:
- `ip`: String (user IP address)
- `reason`: String (block reason)
- `riskAssessment`: Object (from `assessUserRisk()`)
- `recaptchaScore`: Number or null
- `otpCount`: Number
- `durationMs`: Number (default 3600000 = 1 hour)

**Returns**: Promise (void)

**Action**:
1. Creates metadata using `createBlockMetadata()`
2. Calculates `blocked_till` timestamp
3. Inserts into `ip_address` table with metadata
4. Logs to console

**Database Insert**:
```sql
INSERT INTO ip_address (blocked_ip, blocked_till, block_reason, meta_data)
VALUES (167773121, '2026-05-30T15:32:15Z', 'reason', '{"...metadata..."}')
```

---

### 9. blockIp(ip, reason, durationMs) [LEGACY]
**Purpose**: Legacy function for backward compatibility

**Parameters**:
- `ip`: String
- `reason`: String (default: 'Suspicious reCAPTCHA score / OTP abuse')
- `durationMs`: Number (default: 3600000)

**Implementation**:
```javascript
async function blockIp(ip, reason, durationMs) {
  const riskAssessment = assessUserRisk(null, 0);
  await blockIpWithMetadata(ip, reason, riskAssessment, null, 0, durationMs);
}
```

**Note**: All modern code uses `blockIpWithMetadata()` instead

---

## Session Metadata Object

### Tracked Properties

```javascript
sessionMetadata = {
  // Session identification
  sessionId: "session_1717077135000_7k9m2n3p",
  sessionStart: "2026-05-30T14:32:15.000Z",

  // Device info (collected once)
  browserInfo: { /* full browser data */ },
  deviceFingerprint: "a1b2c3d4e5f6g7h8",

  // Counters (updated per request)
  requestCount: 5,           // Incremented in performSecurityCheckBeforeOtp()
  failedAttempts: 2,         // Incremented on failed actions

  // Arrays (appended to per action)
  suspiciousIndicators: ["low_recaptcha_score"],
  recaptchaScores: [0.95, 0.88, 0.28],
  otpRequests: [
    { timestamp, type, email, success, error? },
    { timestamp, type, email, success }
  ]
}
```

### When Updated

```javascript
// On page load
sessionMetadata = initializeSessionMetadata()

// Per security check
sessionMetadata.requestCount++

// Per failed action
sessionMetadata.failedAttempts++

// Per reCAPTCHA score received
sessionMetadata.recaptchaScores.push(score)
sessionMetadata.suspiciousIndicators = riskAssessment.indicators

// Per OTP action
sessionMetadata.otpRequests.push({ timestamp, type, ... })
```

---

## Usage Examples

### Example 1: Risk Assessment
```javascript
const score = 0.28;  // reCAPTCHA v3 score
const otpCount = 3;  // Third OTP request

const risk = assessUserRisk(score, otpCount);
console.log(risk);

// Output:
{
  riskScore: 65,
  riskLevel: "high",
  indicators: [
    "very_low_recaptcha_score",
    "moderate_otp_request_count"
  ],
  timestamp: "2026-05-30T14:32:15.000Z"
}
```

### Example 2: Create and Store Metadata
```javascript
const userIp = "192.168.1.1";
const reason = "Suspicious reCAPTCHA score (0.28) detected";
const riskAssessment = assessUserRisk(0.28, 3);

await blockIpWithMetadata(
  userIp,
  reason,
  riskAssessment,
  0.28,        // recaptchaScore
  3,           // otpCount
  3600000      // 1 hour block
);

// IP is now blocked and metadata is stored in database
```

### Example 3: Query Metadata
```javascript
// In backend or database viewer
SELECT meta_data FROM ip_address 
WHERE blocked_ip = 167773121

// Returns:
{
  "blockedAt": "2026-05-30T14:32:15.000Z",
  "blockReason": "Suspicious reCAPTCHA score (0.28) detected",
  "recaptchaScore": 0.28,
  "riskAssessment": {
    "riskScore": 65,
    "riskLevel": "high",
    "indicators": ["very_low_recaptcha_score"]
  },
  ...
}
```

---

## Integration Points

### In performSecurityCheckBeforeOtp()
```javascript
sessionMetadata.requestCount++;  // Track this request

const riskAssessment = assessUserRisk(score, otpCount);
sessionMetadata.suspiciousIndicators = riskAssessment.indicators;

await blockIpWithMetadata(ip, reason, riskAssessment, score, otpCount);
```

### In obStep1() / loginSendOtp()
```javascript
sessionMetadata.otpRequests.push({
  timestamp: new Date().toISOString(),
  type: 'initial',
  email,
  success: true
});

// On error:
sessionMetadata.failedAttempts++;
```

### In obVerifyOtp() / loginVerify()
```javascript
// On success:
sessionMetadata.otpRequests.push({
  timestamp: new Date().toISOString(),
  type: 'verification',
  success: true
});

// On failure:
sessionMetadata.failedAttempts++;
sessionMetadata.otpRequests.push({
  timestamp: new Date().toISOString(),
  type: 'verification',
  success: false,
  error: err.message
});
```

---

## Debugging Tips

### View session metadata in browser console
```javascript
// In browser DevTools Console:
console.log(sessionMetadata)

// View specific property:
console.log(sessionMetadata.deviceFingerprint)
console.log(sessionMetadata.recaptchaScores)
console.log(sessionMetadata.suspiciousIndicators)
```

### Monitor risk assessment
```javascript
// Add to performSecurityCheckBeforeOtp() debugging:
const risk = assessUserRisk(score, otpCount);
console.log('Risk Assessment:', risk);
```

### Check what's stored in database
```javascript
// In Supabase dashboard or SQL editor:
SELECT 
  blocked_ip,
  meta_data ->> 'blockReason' as reason,
  meta_data ->> 'riskLevel' as risk_level,
  meta_data ->> 'sessionId' as session_id
FROM ip_address
ORDER BY created_at DESC
LIMIT 5;
```

---

## Performance Considerations

### Memory Usage
- Session metadata: ~2-5 KB per session
- Browser info: ~0.5 KB
- Device fingerprint: ~50 bytes
- Metadata JSON: ~1-2 KB per block

### Database Considerations
- JSONB is efficient for querying
- GIN index recommended: `CREATE INDEX idx_ip_meta ON ip_address USING GIN(meta_data);`
- Auto-cleanup after 24 hours removes old data

### Processing Speed
- Risk assessment: <1ms
- Fingerprint generation: <1ms
- Metadata creation: <1ms
- Total overhead per security check: <5ms

---

## Future Enhancements

Possible additions:
- Machine learning on metadata patterns
- Geographic anomaly detection
- VPN/Proxy detection
- Session comparison (detect account takeover)
- Behavioral biometrics
- API abuse pattern recognition

All can be built on top of the current metadata system!
