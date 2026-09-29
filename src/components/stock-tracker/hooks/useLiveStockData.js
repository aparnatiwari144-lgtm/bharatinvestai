import { useState, useEffect, useRef, useCallback } from 'react';
import axiosClient from '../../../api/axiosClient.js';

const POLL_INTERVAL = 12000; // 12 seconds

/**
 * Custom hook for live stock data polling
 * @param {string} symbol - Stock symbol (e.g. "TCS")
 * @returns {{ quote, chartData, reason, prediction, loading, error, lastUpdated }}
 */
export default function useLiveStockData(symbol) {
  const [quote, setQuote] = useState(null);
  const [chartData, setChartData] = useState([]);
  const [reason, setReason] = useState(null);
  const [prediction, setPrediction] = useState(null);
  const [predictionError, setPredictionError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const intervalRef = useRef(null);
  const isMountedRef = useRef(true);

  const fetchAll = useCallback(async (isInitial = false) => {
    if (!symbol) return;

    if (isInitial) setLoading(true);

    try {
      const [quoteRes, eventsRes, reasonRes, predictionRes] = await Promise.allSettled([
        axiosClient.get(`/stock/${symbol}/quote`),
        axiosClient.get(`/stock/${symbol}/events`),
        axiosClient.get(`/stock/${symbol}/reason`),
        // Prediction includes ML/RAG/optional Gemini work. Refresh it only when
        // a symbol is selected, not alongside the live-price polling loop.
        isInitial ? axiosClient.get(`/stock-prediction/${symbol}`) : Promise.resolve(null),
      ]);

      if (!isMountedRef.current) return;

      // Process quote
      if (quoteRes.status === 'fulfilled') {
        setQuote(quoteRes.value);
      }

      // Process events chart data (contains full chart history with events injected)
      if (eventsRes.status === 'fulfilled') {
        const data = Array.isArray(eventsRes.value) ? eventsRes.value : [];
        setChartData(data);
      }

      // Process reason
      if (reasonRes.status === 'fulfilled') {
        setReason(reasonRes.value);
      }

      if (isInitial && predictionRes.status === 'fulfilled') {
        setPrediction(predictionRes.value);
        setPredictionError(null);
      } else if (isInitial) {
        setPrediction(null);
        setPredictionError(predictionRes.reason?.response?.data?.message || 'Prediction is not available for this symbol yet.');
      }

      // Check if all failed
      const allFailed =
        quoteRes.status === 'rejected' &&
        eventsRes.status === 'rejected' &&
        reasonRes.status === 'rejected';

      if (allFailed) {
        setError('Unable to fetch stock data. Please check your connection and try again.');
      } else {
        setError(null);
      }

      setLastUpdated(new Date());
    } catch (err) {
      if (!isMountedRef.current) return;
      setError('An unexpected error occurred while fetching data.');
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }, [symbol]);

  // Initial fetch + set up polling
  useEffect(() => {
    isMountedRef.current = true;

    // Reset state on symbol change
    setLoading(true);
    setError(null);
    setQuote(null);
    setChartData([]);
    setReason(null);
    setPrediction(null);
    setPredictionError(null);

    // Initial fetch
    fetchAll(true);

    // Determine if market is currently open in IST
    const now = new Date();
    const istOffset = 5.5 * 60 * 60 * 1000;
    const istTime = new Date(now.getTime() + now.getTimezoneOffset() * 60000 + istOffset);
    const isWeekday = istTime.getDay() >= 1 && istTime.getDay() <= 5;
    const timeInMinutes = istTime.getHours() * 60 + istTime.getMinutes();
    const isMarketOpenLocal = isWeekday && timeInMinutes >= 9 * 60 + 15 && timeInMinutes <= 15 * 60 + 30;

    // Set up polling interval only if market is open
    if (isMarketOpenLocal) {
      intervalRef.current = setInterval(() => {
        fetchAll(false);
      }, POLL_INTERVAL);
    }

    // Cleanup on unmount or symbol change
    return () => {
      isMountedRef.current = false;
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [symbol, fetchAll]);

  return { quote, chartData, reason, prediction, predictionError, loading, error, lastUpdated };
}
