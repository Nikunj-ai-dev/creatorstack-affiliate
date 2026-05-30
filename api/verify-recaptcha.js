/**
 * Netlify Serverless Function: Verify reCAPTCHA Token
 * 
 * Endpoint: POST /api/verify-recaptcha
 * 
 * Environment Variables Required (set in Netlify Dashboard):
 * - RECAPTCHA_SECRET_KEY: 6LfZ1QMtAAAAALvF-kg3i6SyERjfWIwPoN-wYP9G
 * 
 * Request Body:
 * {
 *   "token": "string",     // reCAPTCHA token from client
 *   "action": "string"     // Expected action: "signup" or "login"
 * }
 * 
 * Response:
 * {
 *   "success": boolean,    // Whether verification succeeded
 *   "score": number,       // 0.0 (bot) to 1.0 (human)
 *   "action": string,      // The action name
 *   "challenge_ts": string,// When the challenge was completed
 *   "hostname": string     // The hostname where the challenge was completed
 * }
 */

const axios = require('axios');

exports.handler = async (event) => {
  // Only allow POST requests
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: 'Method not allowed' })
    };
  }

  try {
    // Parse request body
    let requestData;
    try {
      requestData = JSON.parse(event.body || '{}');
    } catch {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Invalid JSON in request body' })
      };
    }

    const { token, action } = requestData;

    // Validate inputs
    if (!token) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Token is required' })
      };
    }

    if (!action) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Action is required' })
      };
    }

    // Verify token must be set
    const secretKey = process.env.RECAPTCHA_SECRET_KEY;
    if (!secretKey) {
      console.error('❌ RECAPTCHA_SECRET_KEY not set in environment variables');
      return {
        statusCode: 500,
        body: JSON.stringify({ 
          error: 'Server configuration error',
          details: 'RECAPTCHA_SECRET_KEY not configured'
        })
      };
    }

    // Call Google reCAPTCHA verification API
    const verificationUrl = 'https://www.google.com/recaptcha/api/siteverify';
    
    const response = await axios.post(verificationUrl, null, {
      params: {
        secret: secretKey,
        response: token
      },
      timeout: 10000 // 10 second timeout
    });

    const data = response.data;

    // Validate response from Google
    if (!data.success) {
      console.warn('⚠️  reCAPTCHA verification failed:', {
        action,
        errors: data['error-codes']
      });
      
      return {
        statusCode: 200,
        body: JSON.stringify({
          success: false,
          score: 0,
          action: data.action || action,
          errors: data['error-codes']
        })
      };
    }

    // Verify action matches
    if (data.action !== action) {
      console.warn('⚠️  Action mismatch in reCAPTCHA response:', {
        expected: action,
        received: data.action
      });

      return {
        statusCode: 200,
        body: JSON.stringify({
          success: false,
          score: data.score,
          action: data.action,
          error: 'Action mismatch'
        })
      };
    }

    // Return successful verification
    return {
      statusCode: 200,
      body: JSON.stringify({
        success: true,
        score: data.score,
        action: data.action,
        challenge_ts: data.challenge_ts,
        hostname: data.hostname
      })
    };

  } catch (error) {
    console.error('❌ reCAPTCHA verification error:', {
      message: error.message,
      code: error.code
    });

    return {
      statusCode: 500,
      body: JSON.stringify({
        error: 'Verification failed',
        details: error.message
      })
    };
  }
};
