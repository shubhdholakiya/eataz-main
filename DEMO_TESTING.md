# Demo Flow Testing Guide

## 🎯 Current Implementation Status

✅ **Completed:**
- New home page with instant demo creation
- Demo context and state management  
- Demo badges and UI indicators
- Frontend demo simulation (development mode)
- Complete database schema for demo tables
- All Edge Functions for demo operations

🚧 **In Progress:**
- Dashboard integration with demo mode
- Kitchen/Orders pages demo integration
- QR ordering flow for demo restaurants

## 🚀 Testing the Demo UI (Frontend Only)

### Prerequisites
```bash
npm install
npm run dev
```

### Test Flow

1. **Visit Home Page**
   - Navigate to `http://localhost:8081` (or check terminal for the correct port)
   - You'll see the new landing page with demo creation form

2. **Create Demo Restaurant**
   - Enter restaurant name: `"Mario's Pizza"`
   - Enter subdomain: `"mario-pizza"` (or leave blank for auto-generation)
   - Click **"Start Free Demo"**

3. **Demo Dashboard**
   - Should redirect to `/r/mario-pizza/dashboard?mode=demo`
   - Look for demo badge in top-right corner
   - Badge shows countdown timer and controls

4. **Test Demo Features**
   - **QR Codes Button**: Click to see modal with 6 sample QR codes
   - **Go Live Button**: Shows "Convert to Real" option (not implemented yet)
   - **X Button**: Ends demo session with confirmation

### Expected Behavior

- ✅ Demo badge appears with countdown timer
- ✅ QR codes modal shows 6 table QR codes with working URLs
- ✅ Demo state persists in localStorage
- ✅ End demo clears all data and redirects to home
- ✅ Demo expires after 24 hours (simulated in dev mode)

## 🔧 Backend Setup (For Full Testing)

When you're ready to test the full backend integration:

### 1. Setup Supabase Local Development
```bash
# Install Docker Desktop first
# Then in supabase directory:
npx supabase start
npx supabase db reset
```

### 2. Deploy Edge Functions
```bash
npx supabase login
npx supabase functions deploy create-demo-restaurant
npx supabase functions deploy demo-place-order  
npx supabase functions deploy demo-update-order-status
npx supabase functions deploy demo-pay
npx supabase functions deploy cleanup-expired-demos
```

### 3. Environment Variables
Add to `.env.local`:
```
DEMO_JWT_SECRET=your-demo-jwt-secret-key
CRON_SECRET=your-cron-secret-key
```

## 📱 Demo Flow (Once Backend is Ready)

```
Home Page 
   ↓ Enter restaurant details
   ↓ Click "Start Free Demo"
Demo Restaurant Created (24h expiration)
   ↓
Dashboard with Demo Badge
   ↓ Click "QR Codes" 
Sample QR Codes Generated
   ↓ Scan QR / Visit URL
Customer Menu (Demo Restaurant)
   ↓ Add items to cart
   ↓ Place order with mock payment
Order in Kitchen Queue (Real-time)
   ↓ Kitchen staff updates status
Order Status Updates (Real-time)
   ↓ After 24 hours
Auto-cleanup (All demo data deleted)
```

## 🎨 UI Components Added

- **`IndexV2.tsx`**: New landing page with instant demo
- **`DemoBadgeV2.tsx`**: Demo indicator with QR codes and controls  
- **`DemoProviderV2.tsx`**: Demo context provider
- **`useDemoV2.ts`**: Demo state management hook
- **`ProtectedRouteV2.tsx`**: Routes that work with demo mode

## 🗃️ Database Schema

All demo tables are prefixed with `demo_*`:
- `demo_restaurants` - Demo restaurant instances
- `demo_locations` - Restaurant locations  
- `demo_tables` - Tables with QR codes
- `demo_menu_categories` - Menu categories
- `demo_menu_items` - Menu items with prices
- `demo_orders` - Customer orders
- `demo_order_items` - Order line items
- `demo_payments` - Payment records
- `demo_events` - Audit/analytics events

## 🔐 Security Features

- **Rate Limiting**: 3 demos per IP per hour
- **Auto-expiration**: 24-hour demo lifespan
- **Data Isolation**: Separate demo tables with strict RLS
- **JWT Authentication**: Signed demo tokens for API access
- **Automatic Cleanup**: Cron job removes expired demos

## 🐛 Troubleshooting

**Demo not creating?**
- Check browser console for errors
- Verify dev server is running on port 5173

**Demo badge not showing?**
- Check if demo state is in localStorage
- Verify demo hasn't expired

**QR codes not working?**
- QR codes work but lead to pages that need backend integration
- For now, they show the structure of demo URLs

## 🚀 Next Steps

1. **Test the frontend demo UI** (available now)
2. **Set up Supabase local development** when ready
3. **Deploy Edge Functions** for full backend
4. **Integrate existing pages** with demo mode
5. **Implement Convert to Real** functionality

The demo system foundation is complete and ready for testing!
