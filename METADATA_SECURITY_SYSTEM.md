# Enhanced Security with Metadata System

## Overview

The affiliate portal now uses a sophisticated **metadata system** stored in the `ip_address` table's `meta_data` JSONB column to collect rich security intelligence about blocked IPs.

---

## Metadata Structure

When an IP is blocked, the following metadata is stored in JSONB format:

```json
{
  "blockedAt": "2026-05-30T14:32:15.000Z",
  "blockReason": "Suspicious reCAPTCHA score (0.28) detected - Risk: high",
  "blockType": "suspicious_bot",
  "recaptchaScore": 0.28,
  "otpRequestCount": 3,
  "riskAssessment": {
    "riskScore": 65,
    "riskLevel": "high",
    "indicators": [
      "very_low_recaptcha_score",
      "moderate_otp_request_count",
      "multiple_failed_attempts"
    ],
    "timestamp": "2026-05-30T14:32:15.000Z"
  },
  "browserFingerprint": "a1b2c3d4e5f6g7h8",
  "sessionId": "session_1717077135000_7k9m2n3p",
  "browserInfo": {
    "userAgent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    "timezone": "Asia/Kolkata",
    "language": "en-US",
    "screenResolution": "1920x1080"
  },
  "suspiciousIndicators": [
    "very_low_recaptcha_score",
    "moderate_otp_request_count"
  ],
  "attemptHistory": {
    "totalAttempts": 5,
    "failedAttempts": 2,
    "otpRequests": 3
  },
  "geo": {
    "country": "IN",
    "timestamp": "2026-05-30T14:32:15.000Z"
  }
}
```

---

## Metadata Components

### 1. **Block Information**
```json
{
  "blockedAt": "ISO timestamp when IP was blocked",
  "blockReason": "Human-readable reason for blocking",
  "blockType": "suspicious_bot | rate_limit_exceeded | security_violation"
}
```

### 2. **Security Scores**
```json
{
  "recaptchaScore": 0.0-1.0,  // 0=bot, 1=human
  "otpRequestCount": number,   // Total OTP requests from this IP
  "riskAssessment": {
    "riskScore": 0-100,        // Overall risk score
    "riskLevel": "low|medium|high|critical",
    "indicators": [
      "very_low_recaptcha_score",
      "low_recaptcha_score",
      "moderate_recaptcha_score",
      "high_otp_request_count",
      "moderate_otp_request_count",
      "multiple_failed_attempts",
      "cookies_disabled",
      "do_not_track_enabled"
    ]
  }
}
```

### 3. **Browser & Device Information**
```json
{
  "browserFingerprint": "hash_of_browser_characteristics",
  "sessionId": "unique_session_identifier",
  "browserInfo": {
    "userAgent": "full user agent string",
    "timezone": "Asia/Kolkata",
    "language": "en-US",
    "screenResolution": "1920x1080"
  }
}
```

### 4. **Behavior Tracking**
```json
{
  "suspiciousIndicators": ["array of risk flags"],
  "attemptHistory": {
    "totalAttempts": 5,
    "failedAttempts": 2,
    "otpRequests": 3
  }
}
```

### 5. **Geolocation**
```json
{
  "geo": {
    "country": "ISO country code",
    "timestamp": "when geo was detected"
  }
}
```

---

## Risk Assessment Algorithm

The system calculates risk using multiple factors:

### reCAPTCHA Score Analysis
- **Score < 0.3**: +40 points (very likely bot)
- **Score 0.3-0.5**: +25 points (likely bot)
- **Score 0.5-0.7**: +10 points (moderate risk)

### OTP Request Patterns
- **8+ requests**: +20 points (excessive)
- **5-7 requests**: +10 points (suspicious)
- **< 5 requests**: 0 points (normal)

### Session Behavior
- **3+ failed attempts**: +15 points (suspicious)
- **Cookies disabled**: +10 points (evasion tactic)
- **Do Not Track enabled**: +5 points (privacy conscious)

### Risk Score Interpretation
```javascript
riskScore >= 50: Critical (immediate block)
riskScore 35-49: High (require v2 challenge)
riskScore 20-34: Medium (monitor)
riskScore < 20: Low (allow)
```

---

## Suspicious Indicators

### Auto-Detected by System

```javascript
const indicators = {
  // reCAPTCHA-related
  'very_low_recaptcha_score': 'Score < 0.3',
  'low_recaptcha_score': 'Score 0.3-0.5',
  'moderate_recaptcha_score': 'Score 0.5-0.7',

  // OTP-related
  'high_otp_request_count': '8+ requests in 24h',
  'moderate_otp_request_count': '5-7 requests in 24h',

  // Behavior-related
  'multiple_failed_attempts': '3+ failed OTP verifications',

  // Browser-related
  'cookies_disabled': 'User has disabled cookies',
  'do_not_track_enabled': 'DoNotTrack header sent'
};
```

---

## Device Fingerprinting

The system generates a unique device fingerprint based on:

1. **User Agent** - Browser and OS information
2. **Timezone** - User's local timezone
3. **Language** - Browser language setting
4. **Screen Resolution** - Display dimensions
5. **Platform** - OS type (Windows, Mac, Linux, etc.)
6. **Hardware** - CPU cores available

Example fingerprint flow:
```javascript
fingerprintData = "Mozilla/5.0|en-US|Asia/Kolkata|1920x1080|MacIntel|8"
hash = SHA-like hash of above
fingerprint = "a1b2c3d4e5f6g7h8"  // 16-char hex
```

This helps:
- ✅ Detect if same device uses multiple IPs
- ✅ Identify automated attacks (multiple IPs, same fingerprint)
- ✅ Prevent distributed bot networks

---

## Session Tracking

Each user session gets a unique identifier:

```javascript
sessionId = "session_" + timestamp + "_" + random
// Example: "session_1717077135000_7k9m2n3p"
```

Tracks per session:
- **Session start time**
- **Total requests made**
- **Failed attempts**
- **OTP requests history**
- **reCAPTCHA scores collected**
- **Suspicious indicators found**

---

## OTP Request History

Every OTP request is tracked with details:

```javascript
{
  timestamp: "2026-05-30T14:32:15.000Z",
  type: "initial | resend",
  email: "user@example.com",
  success: true,
  error: "optional error message"
}
```

Enables:
- ✅ Timeline of what happened
- ✅ Pattern detection (rapid resends)
- ✅ Account recovery insights

---

## Query Examples

### Find all suspicious IPs blocked today

```sql
SELECT 
  blocked_ip,
  blocked_till,
  meta_data ->> 'blockReason' AS reason,
  meta_data -> 'riskAssessment' ->> 'riskLevel' AS riskLevel,
  meta_data ->> 'recaptchaScore' AS recaptchaScore
FROM ip_address
WHERE created_at > NOW() - INTERVAL '24 hours'
  AND meta_data -> 'riskAssessment' ->> 'riskLevel' IN ('high', 'critical')
ORDER BY created_at DESC;
```

### Find repeat offenders (same device fingerprint)

```sql
SELECT 
  meta_data ->> 'browserFingerprint' AS fingerprint,
  COUNT(*) AS blockCount,
  ARRAY_AGG(blocked_ip) AS ips,
  MAX(created_at) AS lastBlock
FROM ip_address
WHERE meta_data IS NOT NULL
GROUP BY meta_data ->> 'browserFingerprint'
HAVING COUNT(*) > 1
ORDER BY blockCount DESC;
```

### Analyze reCAPTCHA scores

```sql
SELECT 
  CAST(meta_data ->> 'recaptchaScore' AS NUMERIC) AS score,
  COUNT(*) AS frequency,
  meta_data ->> 'blockType' AS blockType
FROM ip_address
WHERE meta_data ->> 'recaptchaScore' IS NOT NULL
GROUP BY score, blockType
ORDER BY score DESC;
```

### Find IPs with highest risk scores

```sql
SELECT 
  blocked_ip,
  meta_data ->> 'blockReason' AS reason,
  CAST(meta_data -> 'riskAssessment' ->> 'riskScore' AS INTEGER) AS riskScore,
  meta_data -> 'riskAssessment' -> 'indicators' AS indicators,
  blocked_till
FROM ip_address
WHERE meta_data -> 'riskAssessment' ->> 'riskScore' IS NOT NULL
ORDER BY CAST(meta_data -> 'riskAssessment' ->> 'riskScore' AS INTEGER) DESC
LIMIT 20;
```

---

## Backend Integration

### When recording metadata

The backend should store all metadata when:

1. ✅ IP is blocked for OTP abuse
2. ✅ IP is blocked for suspicious reCAPTCHA score
3. ✅ IP is blocked for multiple failed attempts
4. ✅ User passes security but has medium risk (for monitoring)

### Sample endpoint enhancement

```javascript
POST /api/verify-recaptcha

Response now includes:
{
  success: true,
  score: 0.95,
  action: "signup",
  shouldStoreMetadata: true,  // NEW
  metadata: {                 // NEW
    riskLevel: "low",
    indicators: [],
    sessionId: "..."
  }
}
```

---

## Privacy & Compliance

### Data Collected
✅ Technical data only (no personally identifiable info before verification)
- Browser fingerprint
- Session ID
- reCAPTCHA score
- Device capabilities
- Timezone/Language

### Data NOT Collected
❌ Passwords
❌ Payment information
❌ Personal details (until email verification)
❌ Location (only country from IP)

### Data Retention
- **Blocked IPs**: 24 hours (auto-cleanup)
- **Metadata**: Kept for security analysis
- **User consent**: Implied by using the service

---

## Monitoring Dashboard (Future)

Potential admin features using metadata:

```javascript
Dashboard Metrics:
├─ Blocked IPs today: 47
├─ Most common block reason: "Suspicious reCAPTCHA" (60%)
├─ Average risk score: 52
├─ Unique device fingerprints: 38
├─ Repeat offenders: 12
├─ Geographic distribution: [map]
├─ reCAPTCHA score distribution: [chart]
└─ OTP abuse patterns: [timeline]
```

---

## Security Best Practices

### Do's ✅
- ✅ Monitor metadata for attacks
- ✅ Use risk assessment to tune thresholds
- ✅ Track device fingerprints for patterns
- ✅ Log all security events
- ✅ Review high-risk blocks manually
- ✅ Adjust thresholds based on data

### Don'ts ❌
- ❌ Use metadata to discriminate users
- ❌ Share metadata with third parties
- ❌ Store permanent user profiles
- ❌ Use fingerprints for tracking (privacy)
- ❌ Assume fingerprint = unique person
- ❌ Block without fallback

---

## Future Enhancements

Potential additions:

1. **Geolocation Analysis**
   - Impossible travel detection
   - Known VPN/Proxy detection

2. **Machine Learning**
   - Learn normal patterns per affiliate
   - Anomaly detection

3. **Browser Automation Detection**
   - Detect headless browsers
   - Detect Selenium/Playwright usage

4. **Network Analysis**
   - Detect datacenter IPs
   - Detect shared hosting abuse

5. **Behavioral Biometrics**
   - Typing patterns
   - Mouse movement patterns
   - Click timing

---

## Summary

The metadata system provides:

| Feature | Benefit |
|---------|---------|
| **Risk Assessment** | Intelligently block suspicious users |
| **Browser Fingerprinting** | Detect coordinated attacks |
| **Session Tracking** | Understand user behavior |
| **OTP History** | Analyze patterns |
| **Geolocation** | Detect geographic anomalies |
| **Analytics** | Improve security over time |

All while maintaining user privacy and providing legitimate users frictionless access!
