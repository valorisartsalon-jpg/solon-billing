# Solon Salon - Frontend

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Open http://localhost:5173
```

### Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start Vite dev server at http://localhost:5173 |
| `npm run build` | Build for production (output to `dist/`) |
| `npm run preview` | Preview production build locally |

### Project Structure

```
src/
├── App.jsx              # Root component with ThemeProvider
├── index.css            # Global CSS variables & components
├── main.jsx             # Entry point
├── contexts/
│   └── ThemeContext.jsx # Theme state (light/dark + custom colors)
├── components/
│   ├── Dashboard.jsx    # Main dashboard layout
│   ├── Header.jsx       # App header with theme toggle
│   ├── ThemeCustomizer.jsx # Full theme customization panel
│   ├── ReportViewer.jsx # PDF/CSV report generation
│   ├── RevenueChart.jsx # Line chart - revenue trend
│   └── SubscriptionChart.jsx # Donut chart - subscription distribution
├── supabaseClient.js    # Supabase SDK initialization
└── api/                 # API integration (to be connected to backend)
```

### Key Features

| Feature | Description |
|---------|-------------|
| **Theme System** | CSS Variables + React Context, localStorage persistence |
| **Light/Dark Mode** | System preference detection + manual toggle |
| **Full Customization** | 10+ color controls (primary, background, accents, etc.) |
| **Responsive Design** | Mobile-first, works 320px - 1400px+ |
| **Charts** | Chart.js via react-chartjs-2 (Revenue & Subscription charts) |
| **Export/Import** | Save/share custom themes as JSON files |
| **Accessibility** | WCAG AA contrast, keyboard navigation, focus visible |
| **Sales Point** | Create customers and record service sales with automatic pricing |
| **Sales Summary** | Daily/monthly, category, repeat-customer and average-bill analysis |
| **Customer Details** | Customer contact, status and recent visit management |
| **Service Details** | Editable services, pricing, duration and combo offers |
| **Stylish Details** | Editable stylist directory and availability status |
| **Appointment Window** | Manual booking with stylist conflict detection |
| **Excel Export** | Export filtered sales to an Excel-compatible CSV |

### 🎨 Theme Customization

Users can personalize **every visual element**:

| Color | Default | User Control |
|-------|---------|--------------|
| Primary | #6366f1 | Color picker |
| Background | #ffffff | Color picker |
| Card Background | #f8fafc | Color picker |
| Text Primary | #1e293b | Color picker |
| Text Secondary | #64748b | Color picker |
| Accent | #10b981 | Color picker |
| Success | #10b981 | Color picker |
| Warning | #f59e0b | Color picker |
| Error | #ef4444 | Color picker |
| Chart 1 | #3b82f6 | Color picker |
| Chart 2 | #8b5cf6 | Color picker |
| Chart 3 | #ec4899 | Color picker |

**Save Theme** → Stores to localStorage, persists across sessions
**Export Theme** → Downloads JSON file to share
**Import Theme** → Uploads JSON file to apply teammate's theme

### 📱 Responsive Breakpoints

| Screen Size | Layout |
|-------------|--------|
| ≤640px (Mobile) | Single column, full-width elements |
| 641-1024px (Tablet) | 2-column grids, compact layout |
| ≥1025px (Desktop) | 4-column grids, full feature access |

### 🛠 Development

```bash
# Install dependencies
npm install

# Start dev server
npm run dev

# Build for production
npm run build
```

Run the Supabase migrations in `backend/migrations` before using the salon
operations pages in filename order. The latest migration adds atomic
service/product sale processing, invoice creation, customer ownership checks,
stock decrement, stylist assignment, and sales item-integrity constraints.

### 📦 Dependencies

Key dependencies (see `package.json`):
- `react` and `react-dom` - UI library
- `vite` - Fast build/dev server
- `chart.js` & `react-chartjs-2` - Data visualization
- `lucide-react` - Icon library
- `eslint` - Code linting

### 🌐 Deployment

```bash
# Build for production
npm run build

# Deploy the `dist/` folder to:
- Vercel: `vercel dist`
- Netlify: Drag-and-drop `dist/` folder
- Cloudflare Pages: Connect Git repo
```

### 🎯 Environment Variables

Copy `.env.example` to `.env` and add your project values:

```
VITE_SUPABASE_URL=your-project-url
VITE_SUPABASE_ANON_KEY=your-anon-key
```

Never place a Supabase `service_role` key in frontend environment variables.
Vite exposes `VITE_*` values to browser code; only use the publishable or anon key
in the frontend and enforce access with Supabase RLS policies.

### 📝 Notes

- Replace mock data with actual Supabase API calls
- Configure Supabase project and enable RLS policies
- Add payment gateway integrations (Stripe/Razorpay)
- Customize color palette for brand identity