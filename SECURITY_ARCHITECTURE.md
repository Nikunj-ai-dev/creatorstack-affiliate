# Security System Architecture Overview

## System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         AFFILIATE PORTAL (affiliate.html)               │
│                                                                           │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │                    User Interface Layer                            │ │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐            │ │
│  │  │   Signup     │  │    Login     │  │  Dashboard   │            │ │
│  │  │   Form       │  │    Form      │  │   View       │            │ │
│  │  └──────────────┘  └──────────────┘  └──────────────┘            │ │
│  └────────────────────────────────────────────────────────────────────┘ │
│           ↓                    ↓                      ↓                   │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │              Security Orchestration Layer                         │ │
│  │         performSecurityCheckBeforeOtp()                          │ │
│  │                                                                   │ │
│  │  1️⃣  Get IP (ipify)                                              │ │
│  │  2️⃣  Check IP blocked status                                     │ │
│  │  3️⃣  Count daily OTP requests                                    │ │
│  │  4️⃣  Verify reCAPTCHA v3 token                                   │ │
│  │  5️⃣  Get reCAPTCHA score from backend                            │ │
│  │  6️⃣  Assess user risk                                            │ │
│  │  7️⃣  Block IP if suspicious                                      │ │
│  │  8️⃣  Show reCAPTCHA v2 if needed                                 │ │
│  └────────────────────────────────────────────────────────────────────┘ │
│           │                    │                      │                   │
└───────────┼────────────────────┼──────────────────────┼───────────────────┘
            │                    │                      │
┌───────────▼────────────────────▼──────────────────────▼───────────────────┐
│                      Client-Side Analysis Layer                           │
│                                                                            │
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐       │
│  │   Browser Info   │  │  Device          │  │  Session         │       │
│  │   Collection     │  │  Fingerprinting  │  │  Metadata Track  │       │
│  │                  │  │                  │  │                  │       │
│  │ • UserAgent      │  │ • Hash of:       │  │ • Session ID     │       │
│  │ • Language       │  │   - UserAgent    │  │ • Request count  │       │
│  │ • Timezone       │  │   - Timezone     │  │ • OTP history    │       │
│  │ • Resolution     │  │   - Language     │  │ • Failed attempts│       │
│  │ • Platform       │  │   - Resolution   │  │ • Risk indicators│       │
│  │ • Concurrency    │  │   - Platform     │  │ • Browser info   │       │
│  │ • Cookies        │  │   - Concurrency  │  │                  │       │
│  │ • DoNotTrack     │  │                  │  │ Global Variable  │       │
│  │                  │  │ SHA-256 Hash     │  │ Updated per check│       │
│  └──────────────────┘  └──────────────────┘  └──────────────────┘       │
│           │                    │                      │                   │
└───────────┼────────────────────┼──────────────────────┼───────────────────┘
            │                    │                      │
            └────────────────────┼──────────────────────┘
                                 │
                    ┌────────────▼─────────────┐
                    │  Risk Assessment        │
                    │  (0-100 scoring)        │
                    │                         │
                    │  Score components:      │
                    │  • reCAPTCHA (0-40)     │
                    │  • OTP pattern (0-20)   │
                    │  • Behavior (0-15)      │
                    │  • Browser (0-10)       │
                    │  • Other (0-15)         │
                    │                         │
                    │  Risk Levels:           │
                    │  • Low (0-20)           │
                    │  • Medium (20-35)       │
                    │  • High (35-50)         │
                    │  • Critical (50+)       │
                    └────────────┬────────────┘
                                 │
┌────────────────────────────────▼──────────────────────────────────────────┐
│                     Google API Layer                                      │
│                                                                            │
│  ┌──────────────────┐                        ┌──────────────────┐        │
│  │  reCAPTCHA v3    │                        │  reCAPTCHA v2    │        │
│  │  (Silent)        │                        │  (Challenge)     │        │
│  │                  │                        │                  │        │
│  │ • On every page  │────────────────────→  │ • Shown only if  │        │
│  │ • Returns token  │   if score < 0.5      │   score < 0.5    │        │
│  │ • Zero friction  │                        │ • User proves    │        │
│  │                  │                        │   human          │        │
│  └──────────────────┘                        └──────────────────┘        │
│           │                                          │                    │
└───────────┼──────────────────────────────────────────┼────────────────────┘
            │                                          │
            └──────────────────┬───────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────────────────────┐
│                    Backend Verification Layer                               │
│                                                                              │
│  POST /api/verify-recaptcha                                                │
│  {                                                                          │
│    token: "...",                                                           │
│    action: "signup" | "login"                                              │
│  }                                                                          │
│                                                                              │
│  ↓ Calls Google API with SECRET_KEY                                        │
│                                                                              │
│  Returns:                                                                   │
│  {                                                                          │
│    success: true,                                                          │
│    score: 0.85,              ← 0.0 (bot) to 1.0 (human)                    │
│    action: "signup"                                                        │
│  }                                                                          │
│                                                                              │
│  ✓ Backend MUST verify before trusting!                                    │
│  ✓ Compare action field                                                    │
│  ✓ Check score against threshold                                           │
└──────────────────────────────────────────────────────────────────────────────┘
            │
            ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                        Database Layer (Supabase)                             │
│                                                                              │
│  Table: ip_address                                                          │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │ id (PK)           │ 42                                                 │ │
│  │ created_at        │ 2026-05-30T14:32:15Z                              │ │
│  │ blocked_ip        │ 167773121 (INT form of IP)                        │ │
│  │ blocked_till      │ 2026-05-30T15:32:15Z                              │ │
│  │ block_reason      │ "Suspicious reCAPTCHA score (0.28)"                │ │
│  │ meta_data (JSONB) │ {                                                 │ │
│  │                   │   "blockedAt": "2026-05-30T14:32:15Z",            │ │
│  │                   │   "blockType": "suspicious_bot",                   │ │
│  │                   │   "recaptchaScore": 0.28,                          │ │
│  │                   │   "riskAssessment": {                              │ │
│  │                   │     "riskScore": 65,                              │ │
│  │                   │     "riskLevel": "high",                           │ │
│  │                   │     "indicators": [...]                            │ │
│  │                   │   },                                               │ │
│  │                   │   "browserInfo": {...},                            │ │
│  │                   │   "deviceFingerprint": "a1b2c3d4...",              │ │
│  │                   │   "sessionId": "session_1717077135000_7k9m2n3p",   │ │
│  │                   │   ...                                              │ │
│  │                   │ }                                                  │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│  Table: signups / logins                                                    │
│  (Standard tables - no changes needed)                                      │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │ id, email, otp_hash, created_at, verified_at, etc.                    │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## Data Flow: Normal Signup Journey

```
User opens affiliate.html
        │
        ├─→ initializeSessionMetadata() ────┐
        │   Creates:                        │
        │   • sessionId                     │
        │   • browserInfo                   │ Global object
        │   • deviceFingerprint             │ updated
        │   • tracking arrays               │
        │                                   │
        ├─ Fills signup form                │
        │  • Email: user@example.com        │
        │  • Password: ****                 │
        │                                   │
        ├─ Clicks "Continue"                │
        │         │                          │
        │         ├─→ performSecurityCheckBeforeOtp('signup')
        │         │         │
        │         │         ├─→ Get user IP: 192.168.1.100
        │         │         │
        │         │         ├─→ Check if blocked
        │         │         │   (Not blocked, continue)
        │         │         │
        │         │         ├─→ Count OTP requests
        │         │         │   (First OTP: 0 so far)
        │         │         │
        │         │         ├─→ Load reCAPTCHA v3
        │         │         │   (Get token silently)
        │         │         │
        │         │         ├─→ Send to backend: /api/verify-recaptcha
        │         │         │   Response: { success: true, score: 0.85 }
        │         │         │
        │         │         ├─→ assessUserRisk(0.85, 0)
        │         │         │   • reCAPTCHA 0.85: +0 points
        │         │         │   • OTP count 0: +0 points
        │         │         │   Risk: LOW (score: 5)
        │         │         │
        │         │         ├─→ Update sessionMetadata
        │         │         │   • requestCount: 1
        │         │         │   • recaptchaScores: [0.85]
        │         │         │
        │         │         └─→ Continue normally
        │         │
        │         ├─ Check email exists (via backend)
        │         │
        │         ├─ Generate OTP
        │         │
        │         ├─ Send via SMS/Email
        │         │
        │         ├─ Update sessionMetadata
        │         │  • otpRequests[]: { timestamp, type, email, success }
        │         │
        │         └─ Show OTP input field
        │
        ├─ User enters OTP
        │
        ├─ Clicks "Verify"
        │         │
        │         ├─→ Verify OTP hash
        │         │
        │         ├─→ Update sessionMetadata
        │         │  • otpRequests[]: mark as verified
        │         │
        │         └─ Account created ✓
        │
        └─ Redirect to dashboard
```

---

## Data Flow: Suspicious Signup Journey

```
User (Attacker/Bot) opens affiliate.html
        │
        ├─→ initializeSessionMetadata()
        │   • Creates session tracking
        │
        ├─ Fills signup form (attempt 1)
        │
        ├─ Clicks "Continue"
        │         │
        │         ├─→ performSecurityCheckBeforeOtp('signup')
        │         │         │
        │         │         ├─ Get IP: 192.168.1.50
        │         │         │
        │         │         ├─ Get reCAPTCHA score: 0.15 ⚠️
        │         │         │
        │         │         ├─ assessUserRisk(0.15, 0)
        │         │         │   • reCAPTCHA < 0.3: +40 points
        │         │         │   Risk: CRITICAL (score: 40)
        │         │         │
        │         │         ├─→ createBlockMetadata(0.15, 0, risk, reason)
        │         │         │   Includes:
        │         │         │   • reCAPTCHA score
        │         │         │   • Risk assessment
        │         │         │   • Browser fingerprint
        │         │         │   • Session ID
        │         │         │
        │         │         ├─→ blockIpWithMetadata(...)
        │         │         │   INSERT into ip_address with metadata
        │         │         │
        │         │         ├─ Increment failed attempts
        │         │         │
        │         │         └─ Show reCAPTCHA v2 modal
        │         │
        │         └─ User must prove human
        │
        └─ IP: 192.168.1.50 is now BLOCKED for 1 hour
           Metadata stored with full security intelligence


NEXT: Attacker tries again within 1 hour
        │
        ├─ Clicks "Continue" again
        │         │
        │         ├─→ performSecurityCheckBeforeOtp('signup')
        │         │         │
        │         │         ├─ Get IP: 192.168.1.50
        │         │         │
        │         │         ├─ Check if blocked
        │         │         │   BLOCKED ✓ (until 15:32:15)
        │         │         │   Remaining: 28 minutes
        │         │         │
        │         │         └─ Show IP blocked modal
        │         │
        │         └─ Request blocked immediately
        │
        └─ Portal protected ✓
```

---

## Data Flow: Rate Limiting Journey

```
Attacker runs automated script - Attempt 10 OTPs
        │
        ├─ Request #1 ─→ ✓ OTP sent
        ├─ Request #2 ─→ ✓ OTP sent
        ├─ Request #3 ─→ ✓ OTP sent
        ├─ Request #4 ─→ ✓ OTP sent
        ├─ Request #5 ─→ ✓ OTP sent
        ├─ Request #6 ─→ ✓ OTP sent
        ├─ Request #7 ─→ ✓ OTP sent
        ├─ Request #8 ─→ ✓ OTP sent
        ├─ Request #9 ─→ ✓ OTP sent
        ├─ Request #10 ─→ ✓ OTP sent (last allowed)
        │
        ├─ Request #11 ─→ ✗ Rate limit exceeded!
        │         │
        │         ├─ Count OTP requests for IP: 10
        │         │
        │         ├─ Threshold: 10 (MAX_OTP_PER_DAY)
        │         │   11 > 10 → EXCEED
        │         │
        │         ├─ assessUserRisk(?, 11)
        │         │   • OTP >= 8: +20 points
        │         │   Risk: HIGH/CRITICAL
        │         │
        │         ├─ blockIpWithMetadata()
        │         │   "OTP abuse detected"
        │         │   blockType: "rate_limit_exceeded"
        │         │
        │         └─ Show IP blocked modal
        │
        ├─ Request #12+ ─→ ✗ IP blocked (already in database)
        │
        └─ IP blocked for 1 hour ✓
           Can try again after 15:32:15
```

---

## Component Interaction Sequence

```
Timeline: User requests OTP

T+0ms
  ├─ User clicks "Continue"
  │  └─ obStep1() / loginSendOtp() called

T+10ms
  ├─ performSecurityCheckBeforeOtp() starts
  │  ├─ getIpAddress() - calls ipify
  │  │  └─ Returns: 192.168.1.100

T+50ms
  ├─ ipify API responds with IP
  │  ├─ Check IP blocked status
  │  │  └─ Query ip_address table

T+100ms
  ├─ isIpBlocked() returns true/false
  │  ├─ If true: Show modal & stop
  │  └─ If false: Continue

T+105ms
  ├─ countOtpRequests() - Check daily count
  │  ├─ Query ip_address table
  │  └─ Returns: 2 (less than 10, OK)

T+150ms
  ├─ reCAPTCHA v3 token ready
  │  ├─ grecaptcha.execute('signup')
  │  └─ Returns token

T+200ms
  ├─ Send to backend: /api/verify-recaptcha
  │  ├─ Backend calls Google API
  │  └─ Backend returns score

T+300ms
  ├─ Receive reCAPTCHA score: 0.85
  │  ├─ assessUserRisk(0.85, 2)
  │  │  ├─ Calculate score: 5 (LOW)
  │  │  └─ Returns risk assessment
  │  │
  │  ├─ Update sessionMetadata
  │  │  └─ Add score to array
  │  │
  │  └─ Continue (no blocking needed)

T+305ms
  ├─ Create OTP
  │  ├─ Generate random 6-digit code
  │  └─ Hash for storage

T+310ms
  ├─ Send OTP via SMS/Email
  │  ├─ Call SMS provider
  │  └─ Update database

T+320ms
  ├─ Update sessionMetadata
  │  └─ Add to otpRequests[]

T+350ms
  ├─ Show OTP input field
  └─ User sees: "Enter OTP sent to your email"

TOTAL: ~350ms ✓ Fast and secure!
```

---

## Metadata Storage Structure (JSONB)

```json
{
  "blockedAt": "2026-05-30T14:32:15.000Z",
  "blockReason": "Suspicious reCAPTCHA score (0.28) detected - Risk: high",
  "blockType": "suspicious_bot",
  
  "recaptchaScore": 0.28,
  "recaptchaTimestamp": "2026-05-30T14:32:10.000Z",
  
  "riskAssessment": {
    "riskScore": 65,
    "riskLevel": "high",
    "indicators": [
      "very_low_recaptcha_score",
      "moderate_otp_request_count",
      "cookies_disabled"
    ],
    "scoreBreakdown": {
      "recaptchaPoints": 40,
      "otpPatternPoints": 15,
      "sessionBehaviorPoints": 10
    },
    "timestamp": "2026-05-30T14:32:15.000Z"
  },
  
  "browserFingerprint": "a1b2c3d4e5f6g7h8",
  "sessionId": "session_1717077135000_7k9m2n3p",
  
  "browserInfo": {
    "userAgent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)...",
    "language": "en-US",
    "timezone": "America/Los_Angeles",
    "screenResolution": "1920x1080",
    "colorDepth": 24,
    "pixelDepth": 24,
    "platform": "Win32",
    "hardwareConcurrency": 8,
    "deviceMemory": 16,
    "plugins": 0,
    "cookiesEnabled": false,
    "onLine": true,
    "doNotTrack": "1",
    "timestamp": "2026-05-30T14:32:00.000Z"
  },
  
  "suspiciousIndicators": [
    "very_low_recaptcha_score",
    "moderate_otp_request_count",
    "cookies_disabled",
    "do_not_track_enabled"
  ],
  
  "attemptHistory": {
    "totalAttempts": 5,
    "failedAttempts": 2,
    "otpRequests": 3
  },
  
  "geo": {
    "country": "US",
    "isp": "ISP Name",
    "timestamp": "2026-05-30T14:32:15.000Z"
  },
  
  "metadata": {
    "version": "2.0",
    "systemVersion": "1.0.0",
    "region": "us-east-1"
  }
}
```

---

## Security Levels & Actions

```
┌─────────────────────────────────────────────────────────────┐
│                 RISK ASSESSMENT MATRIX                      │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  SCORE  │  LEVEL      │  INTERPRETATION  │  ACTION          │
│  ────────────────────────────────────────────────────────────│
│  0-20   │  LOW        │  Likely human    │  Allow           │
│  20-35  │  MEDIUM     │  Probably human  │  Monitor         │
│  35-50  │  HIGH       │  Suspicious      │  reCAPTCHA v2    │
│  50+    │  CRITICAL   │  Very suspicious │  BLOCK IP        │
│                                                               │
└─────────────────────────────────────────────────────────────┘

reCAPTCHA SCORE MAPPING:
┌──────────────────────────────────────────────────────────────┐
│  0.0 ←──────────────────────────────────────────────→ 1.0    │
│   ↑                                                    ↑      │
│  BOT                                                HUMAN    │
│                                                                 │
│  0.0-0.3   Very likely bot         +40 risk points           │
│  0.3-0.5   Probably bot             +25 risk points           │
│  0.5-0.7   Uncertain                +10 risk points           │
│  0.7-0.9   Probably human            +5 risk points           │
│  0.9-1.0   Definitely human          +0 risk points           │
└──────────────────────────────────────────────────────────────┘
```

---

## Error Recovery Flow

```
User encounters error
        │
        ├─ "IP Blocked - Try again at 15:32"
        │  └─ User waits or uses different device
        │
        ├─ "Rate limit exceeded"
        │  └─ User waits 24 hours for counter reset
        │
        ├─ "reCAPTCHA failed"
        │  └─ User solves v2 challenge
        │
        ├─ "OTP expired"
        │  └─ User requests new OTP
        │
        ├─ "Wrong OTP"
        │  └─ User retries (no penalty on first few)
        │
        └─ "Network error"
           └─ User tries again
```

---

## Performance Characteristics

```
Operation                    Time      Memory    Network
─────────────────────────────────────────────────────────
Initialize sessionMetadata   <5ms      2KB       0 calls
Collect browser info         <2ms      1KB       0 calls
Generate fingerprint         <1ms      0.1KB     0 calls
Risk assessment              <1ms      0.1KB     0 calls
reCAPTCHA v3 loading         ~500ms    500KB     1 call
IP detection (ipify)         ~200ms    1KB       1 call
Backend verification         ~100ms    1KB       1 call
Database query (blocked IP)  ~50ms     -         1 query
─────────────────────────────────────────────────────────
Total per security check:    ~850ms*   ~5KB      3 calls

* Most time from network/API calls (unavoidable)
* Security analysis <10ms (negligible)
* User doesn't notice delays <1000ms
```

---

**This architecture provides enterprise-grade security while maintaining excellent user experience!**
