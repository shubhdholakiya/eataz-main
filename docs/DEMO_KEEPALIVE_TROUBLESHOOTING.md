# Demo Keep-Alive Troubleshooting

## Purpose

The demo keep-alive system updates the `last_activity_at` timestamp in the `demo_sessions` table to track active demo usage for analytics and session management.

## Why We PATCH

### Analytics & Tracking
- **Usage Analytics**: Track which demos are actively being used
- **Session Management**: Identify abandoned vs active demo sessions
- **Performance Metrics**: Measure demo engagement and retention

### Last Activity Tracking
- **last_seen_at**: Timestamp of last user interaction
- **Session Health**: Helps identify stale demo sessions
- **Cleanup**: Enables automatic cleanup of inactive demos

## Expected Request

### Endpoint
```
PATCH /rest/v1/demo_sessions
```

### Headers
```http
Content-Type: application/json
Authorization: Bearer <anon_key>
x-demo-token: <demo_jwt>
```

### JSON Body Example
```json
{
  "last_activity_at": "2025-01-03T15:30:45.123Z"
}
```

### Implementation
```typescript
// From DemoBadge.tsx lines 39-48
const updateLastActivity = async (demoToken: string) => {
  try {
    await supabase
      .from('demo_sessions')
      .update({ last_activity_at: new Date().toISOString() })
      .eq('demo_token', demoToken);
  } catch (error) {
    console.warn('Failed to update last activity:', error);
  }
};
```

## Chrome DevTools Verification

### Network Tab Setup
1. Open Chrome DevTools (F12)
2. Go to **Network** tab
3. Filter by: `demo_sessions`
4. Look for PATCH requests

### Expected Request Details
```
Method: PATCH
URL: https://vkigavtsfdoehlwbovzi.supabase.co/rest/v1/demo_sessions
Status: 200 OK
```

### Payload Verification
```json
// Request Payload
{
  "last_activity_at": "2025-01-03T15:30:45.123Z"
}

// Response (should be empty or minimal)
[]
```

### Timing
- **Frequency**: Every 1-2 minutes when demo is active
- **Trigger**: When minute boundary changes in countdown timer
- **Condition**: Only when demo session is valid and not expired

## Common Errors

### 400 Bad Request (No Payload)
```
Status: 400
Error: "missing required field: last_activity_at"
```
**Cause**: Request body is empty or malformed
**Fix**: Ensure JSON body contains `last_activity_at` field

### 406 Not Acceptable
```
Status: 406
Error: "Content-Type must be application/json"
```
**Cause**: Missing or incorrect Content-Type header
**Fix**: Ensure `Content-Type: application/json` header is set

### 42501 Insufficient Privilege (RLS)
```
Status: 42501
Error: "new row violates row-level security policy"
```
**Cause**: RLS policy blocks the update
**Fix**: Check RLS policies on `demo_sessions` table

### 404 Not Found
```
Status: 404
Error: "No rows found"
```
**Cause**: Demo session doesn't exist in database
**Fix**: Verify demo session was properly created

## Safe Behavior

### Failures Must Not Block UX
```typescript
// From DemoBadge.tsx lines 39-48
const updateLastActivity = async (demoToken: string) => {
  try {
    await supabase
      .from('demo_sessions')
      .update({ last_activity_at: new Date().toISOString() })
      .eq('demo_token', demoToken);
  } catch (error) {
    console.warn('Failed to update last activity:', error); // Warning only
  }
};
```

### Error Handling Rules
1. **Never throw errors**: All errors are caught and logged as warnings
2. **No user notifications**: Keep-alive failures are silent to user
3. **No retry logic**: Single attempt, fail gracefully
4. **Continue demo**: Demo functionality continues regardless of keep-alive status

## Pseudocode Implementation

### Correct Update Call
```typescript
async function updateDemoKeepAlive(demoToken: string) {
  try {
    const response = await supabase
      .from('demo_sessions')
      .update({ 
        last_activity_at: new Date().toISOString() 
      })
      .eq('demo_token', demoToken);
    
    if (response.error) {
      console.warn('Keep-alive update failed:', response.error);
    } else {
      console.debug('Keep-alive updated successfully');
    }
  } catch (error) {
    console.warn('Keep-alive request failed:', error);
  }
}
```

### Trigger Logic
```typescript
// From DemoBadge.tsx lines 74-76
// Update last activity in database every minute
if (Math.floor(timeLeft / 60) !== Math.floor((timeLeft + 10) / 60)) {
  updateLastActivity(jwt);
}
```

## Database Schema

### demo_sessions Table
```sql
CREATE TABLE demo_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  demo_token TEXT UNIQUE NOT NULL,
  restaurant_id TEXT NOT NULL,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  last_activity_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### RLS Policy (Expected)
```sql
-- Allow updates to last_activity_at for matching demo_token
CREATE POLICY "Allow demo keep-alive updates" ON demo_sessions
  FOR UPDATE USING (demo_token = current_setting('request.jwt.claims', true)::json->>'demo_token');
```

## Testing Keep-Alive

### Manual Test Steps
1. Start a demo session
2. Open Chrome DevTools → Network tab
3. Filter by `demo_sessions`
4. Wait 1-2 minutes
5. Verify PATCH request appears
6. Check request payload and response

### Expected Results
- ✅ PATCH request every 1-2 minutes
- ✅ 200 OK response
- ✅ Empty response body
- ✅ No console errors
- ✅ Demo continues working if keep-alive fails

### Troubleshooting Checklist
- [ ] Demo session exists in database
- [ ] RLS policies allow updates
- [ ] x-demo-token header is present
- [ ] Content-Type is application/json
- [ ] last_activity_at field is included
- [ ] Network connectivity is stable

