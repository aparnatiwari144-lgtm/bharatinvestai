import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest

def detect_events(intraday_data: list):
    """
    Takes a list of dicts: [{'time': '...', 'price': 100}, ...]
    Returns the same list, but with 'isEvent', 'significanceScore', 'changePercent' added.
    
    We use IsolationForest on the absolute rolling returns. IsolationForest is robust
    to outliers and doesn't assume a normal distribution like a simple z-score would,
    which is better for financial time series that often have fat tails.
    """
    if len(intraday_data) < 5:
        # Not enough data for anomaly detection
        for d in intraday_data:
            d['isEvent'] = False
            d['changePercent'] = 0.0
        return intraday_data
        
    df = pd.DataFrame(intraday_data)
    
    # Calculate % return from previous point
    df['return'] = df['price'].pct_change() * 100
    df['return'] = df['return'].fillna(0)
    
    # Features for Isolation Forest
    # We use both the return and the absolute return (magnitude)
    X = df[['return']].copy()
    X['abs_return'] = X['return'].abs()
    
    # Fit Isolation Forest
    # contamination = 0.05 means we expect ~5% of points in a day to be significant events
    iso = IsolationForest(contamination=0.05, random_state=42)
    
    # predict returns 1 for inliers, -1 for outliers
    df['anomaly'] = iso.fit_predict(X)
    
    # decision_function returns an anomaly score (lower is more anomalous)
    # We invert it so higher = more significant
    scores = iso.decision_function(X)
    df['score'] = -scores 
    
    # Normalize score between 0 and 100 for the UI confidence meter
    min_score = df['score'].min()
    max_score = df['score'].max()
    if max_score > min_score:
        df['confidence'] = ((df['score'] - min_score) / (max_score - min_score)) * 100
    else:
        df['confidence'] = 50.0

    # Ensure the first point isn't flagged just because of initialization noise
    df.loc[0, 'anomaly'] = 1 
    
    results = []
    for i, row in df.iterrows():
        # It's an event if anomaly == -1 and the absolute return is somewhat noticeable (> 0.1%)
        # This prevents highlighting microscopic flatline anomalies
        is_event = bool(row['anomaly'] == -1 and abs(row['return']) > 0.1)
        
        results.append({
            "time": row['time'],
            "price": row['price'],
            "volume": row.get('volume', 0),
            "changePercent": round(row['return'], 2),
            "isEvent": is_event,
            "significanceScore": round(row['confidence'], 1) if is_event else 0.0
        })
        
    return results
