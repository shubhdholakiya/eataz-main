# Demo Debug Steps

## Testing the Complete Demo Flow

### Step 1: Clear All Storage
```javascript
// Run in browser console to clear all storage
localStorage.clear();
sessionStorage.clear();
```

### Step 2: Test Demo Creation
1. Visit `http://localhost:8081`
2. Enter "Test Restaurant" and "test123"
3. Click "Start Free Demo"
4. Check console for logs
5. Check localStorage for saved data

### Step 3: Expected localStorage Keys
After creating demo, check these keys exist:
- `eataz:demo_jwt_v2`
- `eataz:demo_restaurant_id_v2`
- `eataz:demo_slug_v2`
- `eataz:demo_expires_at_v2`
- `eataz:demo_restaurant_name_v2`
- `eataz:demo_sample_qrs_v2`

### Step 4: Check Navigation
- Should redirect to: `/r/test123/dashboard?mode=demo`
- Dashboard should load without "Demo Not Found" error

### Step 5: Debug Console Commands
```javascript
// Check demo state
console.log('localStorage demo data:', {
  jwt: localStorage.getItem('eataz:demo_jwt_v2'),
  slug: localStorage.getItem('eataz:demo_slug_v2'),
  name: localStorage.getItem('eataz:demo_restaurant_name_v2')
});
```
