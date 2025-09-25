# Demo System Test Plan

## Manual Test Script (10-15 minutes)

### Prerequisites
- Fresh browser session (clear localStorage)
- Chrome DevTools open
- Network tab filtered by `demo_sessions`

---

## Test 1: Start Demo (2 minutes)

### Steps
1. Navigate to `/` (home page)
2. Enter restaurant name: "Test Restaurant"
3. Click "Start Free Demo" button
4. Wait for redirect

### Expected Results
- ✅ Redirects to `/r/test-restaurant/dashboard?mode=demo`
- ✅ Demo badge appears (top-right corner)
- ✅ Badge shows countdown timer (e.g., "23:59:45 left")
- ✅ Dashboard loads with sample data
- ✅ No console errors

### Verification
```javascript
// Check localStorage keys
console.log({
  jwt: localStorage.getItem('eataz:demo_jwt_v2'),
  slug: localStorage.getItem('eataz:demo_slug_v2'),
  expires: localStorage.getItem('eataz:demo_expires_at_v2')
});
```

---

## Test 2: Place New Counter Order (3 minutes)

### Steps
1. Navigate to Orders page
2. Click "New Order" or use counter order flow
3. Add 2-3 items to cart
4. Set customer name: "Test Customer"
5. Place order
6. Navigate between Orders/Kitchen/Dashboard pages

### Expected Results
- ✅ Order appears in Orders page within 2 seconds
- ✅ Order appears in Kitchen page within 2 seconds
- ✅ Dashboard KPI tiles update (Today's Orders count increases)
- ✅ Order shows correct status: "NEW"
- ✅ No console errors

### Verification
```javascript
// Check orders in localStorage
const orders = JSON.parse(localStorage.getItem('eataz:demo_orders') || '[]');
console.log('Orders count:', orders.length);
console.log('Latest order:', orders[0]);
```

---

## Test 3: Kitchen Pipeline Status Changes (3 minutes)

### Steps
1. Go to Kitchen page
2. Find the test order in "New" column
3. Drag order to "Preparing" column
4. Wait 2 seconds, then drag to "Ready" column
5. Go to Orders page and verify status

### Expected Results
- ✅ Order moves from "New" → "Preparing" → "Ready"
- ✅ Status changes propagate to Orders page within 2 seconds
- ✅ Kitchen queue count updates in Dashboard
- ✅ Order shows correct status colors
- ✅ No console errors

### Verification
```javascript
// Check order status
const orders = JSON.parse(localStorage.getItem('eataz:demo_orders') || '[]');
const testOrder = orders.find(o => o.customer_name === 'Test Customer');
console.log('Order status:', testOrder?.status);
```

---

## Test 4: QR Codes Navigation (2 minutes)

### Steps
1. Navigate to QR Codes page
2. Verify QR codes are displayed
3. Click on a QR code URL
4. Verify it opens the correct table order page

### Expected Results
- ✅ QR Codes page loads with 6 sample QR codes
- ✅ QR URLs contain `?mode=demo` parameter
- ✅ Clicking QR code opens table order page
- ✅ Table order page shows demo menu items
- ✅ No console errors

### Verification
```javascript
// Check QR codes
const qrs = JSON.parse(localStorage.getItem('eataz:demo_sample_qrs_v2') || '[]');
console.log('QR codes count:', qrs.length);
console.log('Sample QR URL:', qrs[0]?.url);
```

---

## Test 5: Keep-Alive PATCH Requests (2 minutes)

### Steps
1. Stay on any demo page
2. Wait 1-2 minutes
3. Check Network tab for PATCH requests
4. Verify request details

### Expected Results
- ✅ PATCH request to `demo_sessions` appears every 1-2 minutes
- ✅ Request includes `x-demo-token` header
- ✅ Request body contains `last_activity_at` timestamp
- ✅ Response is 200 OK
- ✅ Failures show as warnings only (don't break demo)

### Verification
```javascript
// Check Network tab
// Filter: demo_sessions
// Look for: PATCH requests
// Verify: 200 OK status, proper headers, JSON payload
```

---

## Test 6: Expiry Simulation and Teardown (3 minutes)

### Steps
1. Open Chrome DevTools → Application → Local Storage
2. Find `eataz:demo_expires_at_v2` key
3. Change value to past timestamp (e.g., "2024-01-01T00:00:00.000Z")
4. Refresh the page
5. Verify demo cleanup

### Expected Results
- ✅ Demo badge disappears
- ✅ Redirects to home page (`/`)
- ✅ localStorage demo keys are cleared
- ✅ Toast notification: "Demo Expired"
- ✅ No console errors

### Verification
```javascript
// Check localStorage after expiry
console.log('Demo keys after expiry:', {
  jwt: localStorage.getItem('eataz:demo_jwt_v2'),
  slug: localStorage.getItem('eataz:demo_slug_v2'),
  expires: localStorage.getItem('eataz:demo_expires_at_v2')
});
// Should all be null
```

---

## Test 7: Dev Override (2 minutes)

### Steps
1. Start a new demo session
2. Navigate to `/r/test-restaurant/dashboard?mode=demo&forceDemo=1`
3. Verify demo page loads even if logged in
4. Check console logs for override messages

### Expected Results
- ✅ Demo page loads with `forceDemo=1` parameter
- ✅ Console shows: `[SmartDashboardRoute] DEMO (dev override, keys optional)`
- ✅ Demo provider wraps the page
- ✅ No authentication required

### Verification
```javascript
// Check console logs
// Should see: [SmartDashboardRoute] DEMO (dev override, keys optional)
// Should see: DemoProvider rendering...
```

---

## Performance Benchmarks

### Expected Timings
- **Demo creation**: < 2 seconds
- **Order placement**: < 2 seconds
- **Status updates**: < 2 seconds
- **Page navigation**: < 1 second
- **Keep-alive requests**: Every 1-2 minutes

### Error Tolerance
- **Keep-alive failures**: Should not break demo functionality
- **Network errors**: Should show warnings only
- **localStorage errors**: Should fall back gracefully

---

## Test Results Checklist

### ✅ Pass Criteria
- [ ] Demo starts successfully
- [ ] Badge shows countdown timer
- [ ] Orders can be placed and updated
- [ ] Kitchen pipeline works
- [ ] QR codes generate correctly
- [ ] Keep-alive requests work
- [ ] Expiry cleanup works
- [ ] Dev override works
- [ ] No console errors
- [ ] Performance meets benchmarks

### ❌ Fail Criteria
- [ ] Demo creation fails
- [ ] Badge doesn't appear
- [ ] Orders don't update
- [ ] Kitchen pipeline broken
- [ ] QR codes missing
- [ ] Keep-alive blocks UX
- [ ] Expiry doesn't cleanup
- [ ] Console errors present
- [ ] Performance below benchmarks

---

## Troubleshooting Common Issues

### Demo Badge Not Showing
- Check `eataz:demo_jwt_v2` exists in localStorage
- Check `eataz:demo_expires_at_v2` is in future
- Verify DemoProvider wraps the page

### Orders Not Updating
- Check `eataz:demo_orders` in localStorage
- Verify useBackgroundSync is working
- Check for JavaScript errors

### Keep-Alive Failing
- Check Network tab for 400/406/42501 errors
- Verify RLS policies allow updates
- Check x-demo-token header is present

### Page Not Loading
- Check if wrapped in DemoProvider
- Verify localStorage keys are valid
- Check for routing precedence issues

