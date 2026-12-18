import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { CalendarProvider } from './lib/calendarContext';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <CalendarProvider>
    <App />
  </CalendarProvider>
);
