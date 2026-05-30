# Security Metadata Implementation Summary

## ✅ What Has Been Implemented

Your affiliate portal now includes an **advanced metadata tracking system** that stores rich security intelligence in the `ip_address` table's `meta_data` JSONB column.

---

## 🎯 Key Features Added

### 1. **Session Metadata Initialization** ✅
Automatic collection of browser and device information when page loads:

```javascript
sessionMetadata = {
  sessionId: "unique_per_user",
  browserInfo: { userAgent, language, timezone, etc. },
  deviceFingerprint: "hash_of_device_characteristics",
  requestCount: 0,
  failedAttempts: 0,
  suspiciousIndicators: [],
  recaptchaScores: [],
  otpRequests: []
}
```

### 2. **Risk Assessment Algorithm** ✅
Intelligent scoring system:
- **reCAPTCHA score analysis** (0-40 points)
- **OTP request patterns** (0-20 points)
- **Session behavior** (0-15 points)
- **Browser indicators** (0-10 points)
- **Total score**: 0-100 → risk level (low/medium/high/critical)

### 3. **Device Fingerprinting** ✅
Unique identification of user device:
```
Fingerprint = Hash(UserAgent + Timezone + Language + Resolution + Platform + CPU)
```
Helps detect:
- Same device using multiple IPs
- Coordinated bot networks
- Distributed attacks

### 4. **Comprehensive Metadata Storage** ✅
When IP is blocked, complete profile stored:
- Block timing and reason
- reCAPTCHA scores
- Risk assessment details
- Browser/device info
- Session ID for tracking
- Attempt history
- Suspicious indicators
- Geolocation data

### 5. **Enhanced OTP Tracking** ✅
Every OTP action logged:
```javascript
{
  timestamp: "ISO datetime",
  type: "initial|resend|verification",
  email: "user@example.com",
  success: true/false,
  error: "if applicable"
}
```

### 6. **Session Behavior Tracking** ✅
Tracks per session:
- Total requests made
- Failed attempts
- OTP request history
- reCAPTCHA scores
- Suspicious indicators detected

---

## 📊 Metadata Structure (Stored in JSONB)

```json
{
  "blockedAt": "2026-05-30T14:32:15Z",
  "blockReason": "Suspicious reCAPTCHA score (0.28)",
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
    ]
  },
  "browserFingerprint": "a1b2c3d4e5f6g7h8",
  "sessionId": "session_1717077135000_7k9m2n3p",
  "browserInfo": {
    "userAgent": "Mozilla/5.0...",
    "timezone": "Asia/Kolkata",
    "language": "en-US",
    "screenResolution": "1920x1080"
  },
  "attemptHistory": {
    "totalAttempts": 5,
    "failedAttempts": 2,
    "otpRequests": 3
  },
  "geo": {
    "country": "IN",
    "timestamp": "2026-05-30T14:32:15Z"
  }
}
```

---

## 🔍 Suspicious Indicators Auto-Detected

The system automatically flags:

```javascript
// reCAPTCHA-related
'very_low_recaptcha_score'      // Score < 0.3
'low_recaptcha_score'            // Score 0.3-0.5
'moderate_recaptcha_score'       // Score 0.5-0.7

// OTP-related
'high_otp_request_count'         // 8+ requests/day
'moderate_otp_request_count'     // 5-7 requests/day

// Behavior-related
'multiple_failed_attempts'       // 3+ failed OTP verifications

// Browser-related
'cookies_disabled'               // User disabled cookies
'do_not_track_enabled'           // DNT header sent
```

---

## 📈 Risk Scoring System

### Score Calculation
```
Base: 0 points

+ reCAPTCHA Analysis (0-40 points)
  ├─ Score < 0.3: +40 (very likely bot)
  ├─ Score 0.3-0.5: +25 (likely bot)
  └─ Score 0.5-0.7: +10 (moderate risk)

+ OTP Patterns (0-20 points)
  ├─ 8+ requests: +20 (excessive)
  ├─ 5-7 requests: +10 (suspicious)
  └─ <5 requests: 0 (normal)

+ Session Behavior (0-15 points)
  ├─ 3+ failed attempts: +15 (suspicious)
  ├─ Cookies disabled: +10 (evasion tactic)
  └─ Do Not Track: +5 (privacy focused)
```

### Risk Levels
- **Score 0-19**: Low (allow)
- **Score 20-34**: Medium (monitor)
- **Score 35-49**: High (require v2 challenge)
- **Score 50+**: Critical (block immediately)

---

## 🔧 Functions Implemented

### Session Management
```javascript
initializeSessionMetadata()        // Called on page load
generateSessionId()                // Unique ID per session
collectBrowserInfo()               // Gather device data
generateDeviceFingerprint()        // Hash device characteristics
```

### Risk Analysis
```javascript
assessUserRisk(score, otpCount)    // Calculate risk score & level
```

### Metadata Creation
```javascript
createBlockMetadata(...)           // Format complete metadata
identifyBlockType(reason)          // Categorize block reason
```

### IP Blocking
```javascript
blockIpWithMetadata(...)           // Block IP + store metadata
blockIp(...)                       // Legacy function (calls above)
```

### Tracking
```javascript
// Automatically tracks in sessionMetadata:
sessionMetadata.requestCount        // Total requests
sessionMetadata.failedAttempts      // Failed attempts
sessionMetadata.otpRequests[]       // Array of OTP events
sessionMetadata.recaptchaScores[]   // Array of scores
sessionMetadata.suspiciousIndicators[] // Risk flags
```

---

## 🧪 How It Works

### User Signup Flow with Metadata

```
1. User clicks "Apply Now"
   └─ initializeSessionMetadata() called
   └─ Session ID generated
   └─ Browser info collected

2. User enters email & clicks "Continue"
   └─ performSecurityCheckBeforeOtp('signup') called
   └─ sessionMetadata.requestCount++

3. IP check
   └─ If blocked: show block modal
   └─ Session tracked as failed

4. reCAPTCHA v3 check
   └─ Score retrieved (e.g., 0.28)
   └─ sessionMetadata.recaptchaScores.push(0.28)

5. Risk assessment
   └─ assessUserRisk(0.28, 3) = {
       riskScore: 65,
       riskLevel: "high",
       indicators: ["very_low_recaptcha_score", ...]
     }
   └─ sessionMetadata.suspiciousIndicators = [...]

6. If suspicious (score < 0.5)
   └─ createBlockMetadata(...) creates full profile
   └─ blockIpWithMetadata(...) stores in ip_address table
   └─ Show reCAPTCHA v2 challenge
   └─ Show "Access Restricted" modal

7. If suspicious, but user completes v2
   └─ IP remains blocked for 1 hour
   └─ Next attempt will fail with metadata already stored
```

---

## 📋 Database Query Examples

### View all metadata for a blocked IP
```sql
SELECT 
  blocked_ip,
  blocked_till,
  meta_data
FROM ip_address
WHERE blocked_ip = 167773121  -- Your IP as numeric
ORDER BY created_at DESC;
```

### Find high-risk blocks
```sql
SELECT 
  blocked_ip,
  meta_data ->> 'blockReason',
  meta_data -> 'riskAssessment' ->> 'riskLevel',
  meta_data ->> 'recaptchaScore'
FROM ip_address
WHERE meta_data -> 'riskAssessment' ->> 'riskLevel' IN ('high', 'critical')
ORDER BY created_at DESC;
```

### Detect repeat offenders
```sql
SELECT 
  meta_data ->> 'browserFingerprint',
  COUNT(*) as block_count,
  ARRAY_AGG(blocked_ip) as ips
FROM ip_address
WHERE meta_data IS NOT NULL
GROUP BY meta_data ->> 'browserFingerprint'
HAVING COUNT(*) > 1;
```

### Get reCAPTCHA score distribution
```sql
SELECT 
  CAST(meta_data ->> 'recaptchaScore' AS NUMERIC) as score,
  COUNT(*) as frequency
FROM ip_address
WHERE meta_data ->> 'recaptchaScore' IS NOT NULL
GROUP BY score
ORDER BY score;
```

---

## 🛡️ Security Benefits

| Feature | Benefit |
|---------|---------|
| **Session Tracking** | Understand user behavior patterns |
| **Device Fingerprinting** | Detect coordinated attacks |
| **Risk Assessment** | Intelligently block suspicious users |
| **OTP History** | Analyze abuse patterns |
| **Metadata Logging** | Comprehensive audit trail |
| **Browser Indicators** | Detect automation/bots |
| **Score Distribution** | Improve algorithm over time |

---

## 📊 Analytics & Monitoring

With metadata, you can now track:

```javascript
// Daily metrics
Total blocks today: 47
Most common reason: "Suspicious reCAPTCHA" (60%)
Average risk score: 52
Unique device fingerprints: 38
Repeat offenders: 12

// Trends
reCAPTCHA score distribution (chart)
OTP abuse patterns (timeline)
Geographic distribution (map)
Device types blocked (bar chart)
Block type breakdown (pie chart)
```

---

## 🔐 Privacy & Compliance

### What IS stored in metadata ✅
- Technical device characteristics
- Browser capabilities
- Session identifiers
- Security scores
- Timestamps

### What is NOT stored ❌
- Passwords (never)
- Payment info (never)
- Personal details (until verified)
- Location specifics (only country)
- Tracking pixels (no)

### Data Lifecycle
- **Blocked IPs**: Auto-deleted after 24 hours
- **Metadata**: Retained for security analysis
- **User consent**: Implied by using the service

---

## 🚀 Next Steps

### 1. **Deploy Backend Endpoint** ⏳
Still need to create `/api/verify-recaptcha` endpoint

### 2. **Monitor Metadata** 🔍
Start with browser console logs:
```javascript
// Open DevTools Console
// Try signup/login
// Watch for metadata in network requests
```

### 3. **Analyze Patterns** 📊
Query database to find:
- Most blocked reasons
- Most common risk indicators
- Device fingerprint duplicates
- reCAPTCHA score distribution

### 4. **Tune Thresholds** ⚙️
Based on real data:
- Adjust MAX_OTP_PER_DAY if needed
- Adjust SUSPICIOUS_RECAPTCHA_THRESHOLD
- Add custom indicators

---

## 📖 Documentation Reference

- **Full metadata guide**: See `METADATA_SECURITY_SYSTEM.md`
- **Backend setup**: See `SECURITY_SETUP_GUIDE.md`
- **Changes log**: See `SECURITY_CHANGELOG.md`
- **Quick start**: See `SECURITY_QUICK_START.md`

---

## ✅ Implementation Checklist

- [x] Session metadata initialization on page load
- [x] Browser info collection (userAgent, timezone, language, etc.)
- [x] Device fingerprinting (hash-based)
- [x] Risk assessment algorithm (multi-factor)
- [x] Suspicious indicator detection (8+ types)
- [x] Metadata structure design
- [x] IP blocking with metadata storage
- [x] OTP request tracking
- [x] Failed attempt counting
- [x] Session-level tracking
- [x] Risk level determination
- [x] Block type identification
- [x] Integration with security checks
- [x] Tracking in OTP functions
- [x] Tracking in verification functions

**Status**: ✅ **Frontend Complete** | ⏳ **Backend to Deploy**

---

## 🎉 You Now Have

✅ **Advanced threat detection** using metadata
✅ **Device fingerprinting** for bot detection
✅ **Risk scoring** with 8+ indicators
✅ **Session tracking** for behavior analysis
✅ **Complete audit trail** for security incidents
✅ **Analytics capabilities** for monitoring

All stored efficiently in JSONB for easy querying!

---

**Questions?** Check the documentation files or review the browser console for real-time metadata examples.
