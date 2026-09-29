# Stock Tracker Component

A production-ready, portable, AI-powered Stock Tracker component for React + Tailwind CSS + Recharts.

## Installation

Install the required dependencies in your project:
```bash
npm install recharts axios lucide-react
```

## Running the Architecture

This component relies on a Node.js backend (for market data caching/fallback) and a Python FastAPI backend (for scikit-learn anomaly detection and RAG reasons).

1. **Start the Python AI Engine:**
   ```bash
   cd ai-engine
   python -m venv venv
   source venv/bin/activate  # or .\venv\Scripts\activate on Windows
   pip install -r requirements.txt
   uvicorn main:app --port 8000
   ```

2. **Start the Node.js Server:**
   ```bash
   cd server
   npm install
   node index.js
   ```

3. **Start the React Frontend:**
   ```bash
   npm run dev
   ```

## Axios Configuration
Ensure your frontend `axiosClient` points to the Node backend. Example `api/axiosClient.js`:
```javascript
import axios from 'axios';
export default axios.create({
  baseURL: 'http://localhost:3001/api',
});
```

## Theming (CSS Variables)

This component is fully theme-agnostic. You do not need to edit the component files to change colors.
Add the following CSS variables to your `:root` stylesheet (e.g. `index.css`) to customize the theme:

```css
:root {
  /* Directional Colors */
  --stock-up-color: #16A34A; /* Green */
  --stock-down-color: #DC2626; /* Red */
  
  /* Brand/Accent */
  --stock-accent-color: #16A34A; /* Primary Accent */
  --stock-accent-dark: #15803D;
  --stock-accent-glow: rgba(22, 163, 74, 0.15);
  
  /* Backgrounds */
  --stock-bg-main: #FFFFFF; /* Overall app background */
  --stock-bg-card: #F9FAFB; /* Card background */
  --stock-bg-hover: #F3F4F6;
  
  /* Borders */
  --stock-border: #E5E7EB;
  --stock-border-hover: #D1D5DB;
  
  /* Status */
  --stock-success-bg: rgba(22, 163, 74, 0.1);
  --stock-danger: #DC2626;
  --stock-danger-bg: rgba(220, 38, 38, 0.1);
  
  /* Text */
  --stock-text-primary: #111827;
  --stock-text-secondary: #4B5563;
  --stock-text-muted: #9CA3AF;
}
```

## Usage

Simply drop the `StockTrackerPanel` into any page:

```jsx
import StockTrackerPanel from './components/stock-tracker/StockTrackerPanel';

export default function App() {
  return (
    <div className="p-8">
      <StockTrackerPanel symbol="TCS" />
    </div>
  );
}
```
