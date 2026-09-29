import json
import os
import requests
from pathlib import Path

# In-memory store
_corpus = {}

def load_corpus():
    global _corpus
    data_path = Path(__file__).parent.parent / "data" / "evidence_corpus.json"
    if data_path.exists():
        with open(data_path, "r", encoding="utf-8") as f:
            _corpus = json.load(f)
    else:
        _corpus = {}

def get_evidence_for_symbol(symbol: str):
    """
    Returns a list of text snippets relevant to the symbol.
    If NewsAPI key is present, could dynamically fetch headlines here.
    For MVP, uses the static corpus + sector trends.
    """
    if not _corpus:
        load_corpus()
        
    snippets = []
    
    # Check for live News API (Fallback chain)
    news_api_key = os.getenv("NEWS_API_KEY")
    if news_api_key:
        try:
            url = f"https://newsapi.org/v2/everything?q={symbol}&language=en&sortBy=publishedAt&pageSize=5&apiKey={news_api_key}"
            res = requests.get(url, timeout=3)
            if res.status_code == 200:
                articles = res.json().get("articles", [])
                for a in articles:
                    snippets.append({
                        "type": "news",
                        "text": a.get("title") + " - " + (a.get("description") or "")
                    })
        except Exception as e:
            print(f"[NewsAPI] Failed to fetch live news for {symbol}: {e}")

    # Fallback to seed corpus
    if symbol in _corpus:
        snippets.extend(_corpus[symbol])
    
    # Always include sector trends
    if "SECTOR_TRENDS" in _corpus:
        snippets.extend(_corpus["SECTOR_TRENDS"])
        
    # If entirely empty
    if not snippets:
        snippets.append({
            "type": "macro",
            "text": f"Market sentiment drives movement in {symbol} amidst mixed macroeconomic indicators."
        })
        
    return snippets
