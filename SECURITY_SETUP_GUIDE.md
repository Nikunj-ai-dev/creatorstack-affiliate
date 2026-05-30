# CreatorStack Affiliate Portal - Security Setup Guide

## ✅ What's Been Implemented in Frontend

### 1. **reCAPTCHA v3 Integration**
- ✅ Script loaded from `https://www.google.com/recaptcha/api.js`
- ✅ Site Key: `6LfZ1QMtAAAAAGcXvw2EGOu12ILi2UUADQLHx-jg`
- ✅ Automatic verification on signup and login
- ✅ Silent bot detection before OTP creation

### 2. **OTP Rate Limiting**
- ✅ Max **10 OTP requests per IP per 24-hour period**
- ✅ Counts includes both initial and resend requests
- ✅ Automatic rate limit enforcement

### 3. **IP Blocking System**
- ✅ Automatic IP blocking for 1 hour when:
  - User exceeds 10 OTP requests in 24 hours
  - User gets suspicious reCAPTCHA score (< 0.5)
- ✅ Auto-unlock after duration expires
- ✅ User-friendly blocking modal shows remaining time

### 4. **reCAPTCHA v2 Fallback**
- ✅ Triggered when v3 score is suspicious
- ✅ User must complete challenge to proceed
- ✅ Prevents account takeover attempts

### 5. **IP Detection & Storage**
- ✅ Automatic client-side IP detection via `https://api.ipify.org`
- ✅ IP stored in database as numeric value (efficient storage)
- ✅ IP address stored with every OTP request

## ⚠️ Required Backend Implementation

### Backend API Endpoint Required: `/api/verify-recaptcha`

**Purpose**: Verify reCAPTCHA v3 token and return bot/human confidence score

#### Request Format
```
POST /api/verify-recaptcha
Content-Type: application/json

{
  "token": "string",        // reCAPTCHA token from client
  "action": "signup|login"  // Action that triggered the verification
}
```

#### Response Format
```json
{
  "success": true,
  "score": 0.95,           // 0.0 to 1.0, higher = more human
  "action": "signup"
}
```

#### Implementation Steps

**Step 1: Set up reCAPTCHA Secret Key**

Get your Secret Key from Google reCAPTCHA Console:
- Go to: https://www.google.com/recaptcha/admin
- Select your site: `CreatorStack Affiliate Portal`
- Copy the Secret Key
- Store in your environment variables: `RECAPTCHA_SECRET_KEY`

**Step 2: Create the Backend Route**

For **Node.js/Express** (Recommended):

```javascript
const express = require('express');
const fetch = require('node-fetch');
const app = express();

app.use(express.json());

app.post('/api/verify-recaptcha', async (req, res) => {
  const { token, action } = req.body;

  // Validate input
  if (!token || !action) {
    return res.status(400).json({ 
      success: false, 
      error: 'Missing token or action' 
    });
  }

  try {
    // Call Google reCAPTCHA API
    const verifyUrl = 'https://www.google.com/recaptcha/api/siteverify';
    const response = await fetch(verifyUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: `secret=${process.env.RECAPTCHA_SECRET_KEY}&response=${token}`
    });

    const data = await response.json();

    // Verify response
    if (!data.success) {
      return res.json({
        success: false,
        score: 0,
        action: data.action || action,
        error: 'reCAPTCHA verification failed'
      });
    }

    // Return score (higher = more likely human)
    return res.json({
      success: true,
      score: data.score,           // 0.0 to 1.0
      action: data.action,
      challenge_ts: data.challenge_ts,
      hostname: data.hostname
    });

  } catch (error) {
    console.error('reCAPTCHA verification error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error during verification'
    });
  }
});

app.listen(3000, () => console.log('Server running on port 3000'));
```

For **Python/Flask**:

```python
from flask import Flask, request, jsonify
import requests
import os

app = Flask(__name__)

@app.route('/api/verify-recaptcha', methods=['POST'])
def verify_recaptcha():
    data = request.get_json()
    token = data.get('token')
    action = data.get('action')

    if not token or not action:
        return jsonify({'success': False, 'error': 'Missing token or action'}), 400

    try:
        secret_key = os.environ.get('RECAPTCHA_SECRET_KEY')
        verify_url = 'https://www.google.com/recaptcha/api/siteverify'
        
        response = requests.post(verify_url, data={
            'secret': secret_key,
            'response': token
        })
        
        result = response.json()

        if not result.get('success'):
            return jsonify({
                'success': False,
                'score': 0,
                'action': result.get('action', action),
                'error': 'reCAPTCHA verification failed'
            })

        return jsonify({
            'success': True,
            'score': result.get('score'),
            'action': result.get('action'),
            'challenge_ts': result.get('challenge_ts'),
            'hostname': result.get('hostname')
        })

    except Exception as e:
        print(f'reCAPTCHA verification error: {e}')
        return jsonify({'success': False, 'error': 'Server error'}), 500

if __name__ == '__main__':
    app.run(port=3000)
```

For **Supabase Edge Functions** (Recommended for serverless):

```javascript
// supabase/functions/verify-recaptcha/index.ts
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const SECRET_KEY = Deno.env.get("RECAPTCHA_SECRET_KEY");

serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    const { token, action } = await req.json();

    if (!token || !action) {
      return new Response(
        JSON.stringify({ success: false, error: "Missing token or action" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const response = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `secret=${SECRET_KEY}&response=${token}`,
    });

    const data = await response.json();

    return new Response(
      JSON.stringify({
        success: data.success,
        score: data.score || 0,
        action: data.action,
      }),
      { headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Verification error:", error);
    return new Response(
      JSON.stringify({ success: false, error: "Server error" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});
```

**Step 3: Deploy and Test**

1. Deploy your backend endpoint
2. Update `affiliate.html` if your endpoint URL is different (search for `/api/verify-recaptcha`)
3. Test:
   - Try signup/login → should pass security checks
   - Monitor browser console for reCAPTCHA score logs
   - Verify IP blocking works after 10 OTP requests

## 📊 Database Requirements

### Already Updated Tables

The following tables in your database have already been updated:

**ip_address** table:
- `id` - Primary key
- `created_at` - Timestamp
- `blocked_ip` - IP address (numeric)
- `blocked_till` - When block expires
- `block_reason` - Why IP was blocked

**affiliate_email_otp** table additions:
- `ip_address` - Numeric IP of requester
- `is_ip_blocked` - Flag if blocked
- `blocked_at` - When blocked

## 🔒 Security Configuration

### Configurable Constants (in affiliate.html)

```javascript
const RECAPTCHA_SITE_KEY = '6LfZ1QMtAAAAAGcXvw2EGOu12ILi2UUADQLHx-jg';
const MAX_OTP_PER_DAY = 10;              // Max OTP requests per IP per day
const IP_BLOCK_DURATION_MS = 3600000;    // 1 hour (in milliseconds)
const SUSPICIOUS_RECAPTCHA_THRESHOLD = 0.5; // Score below this = suspicious
```

To modify these:
1. Open `affiliate.html`
2. Find the constants section (around line 668)
3. Update as needed

## 🧪 Testing Checklist

- [ ] User can sign up with valid email
- [ ] User receives OTP and can verify
- [ ] Requesting 11 OTPs from same IP shows rate limit error
- [ ] IP is blocked and cannot request OTP
- [ ] Blocked IP modal shows remaining time
- [ ] After 1 hour, IP can request OTP again
- [ ] Resend OTP button also counts toward rate limit
- [ ] reCAPTCHA v3 verification runs silently
- [ ] Backend `/api/verify-recaptcha` endpoint works

## 📋 Deployment Checklist

- [ ] Backend `/api/verify-recaptcha` endpoint is deployed
- [ ] Environment variable `RECAPTCHA_SECRET_KEY` is set
- [ ] Database tables are updated with IP blocking columns
- [ ] IP geolocation API is accessible (ipify.org)
- [ ] reCAPTCHA script loads correctly
- [ ] Test login/signup flows work end-to-end

## 🚨 Troubleshooting

### "reCAPTCHA verification failed"
- Ensure `RECAPTCHA_SECRET_KEY` is correct
- Check backend endpoint is returning proper JSON
- Verify network request is reaching the endpoint

### "Security verification failed. Please try again"
- Check browser console for errors
- Verify reCAPTCHA script is loaded
- Try in incognito mode (clear cache)

### IP getting blocked too quickly
- Check `MAX_OTP_PER_DAY` setting (default 10)
- Check for bugs creating multiple OTP requests
- Verify OTP counting logic in backend

### Block info showing wrong time
- Verify server time is synced correctly
- Check `IP_BLOCK_DURATION_MS` setting
- Database `blocked_till` timestamp should be in UTC

## 📞 Support

For reCAPTCHA issues:
- Admin Console: https://www.google.com/recaptcha/admin
- Documentation: https://developers.google.com/recaptcha/docs/v3

## Summary of Changes

✅ **affiliate.html** - Complete rewrite with security features
- Added reCAPTCHA v3 & v2 support
- Implemented IP rate limiting
- Added IP blocking with auto-unlock
- Enhanced signup/login flows with security checks
- Stores IP address with OTP requests

⏳ **Backend Implementation** - You must create:
- `/api/verify-recaptcha` endpoint to verify reCAPTCHA tokens
- Set `RECAPTCHA_SECRET_KEY` environment variable
- Ensure database is properly updated

**Status**: Frontend ✅ Ready | Backend ⏳ In Progress
