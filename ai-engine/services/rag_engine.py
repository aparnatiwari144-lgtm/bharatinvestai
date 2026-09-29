import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from .evidence_store import get_evidence_for_symbol

def generate_reasons_for_events(symbol: str, events: list):
    """
    RAG Pipeline:
    For each significant event, retrieve relevant context from the evidence store
    and generate a grounded reason.
    """
    # 1. Fetch corpus for this symbol
    corpus_snippets = get_evidence_for_symbol(symbol)
    
    if not corpus_snippets:
        return events
        
    corpus_texts = [s['text'] for s in corpus_snippets]
    
    # 2. Fit TF-IDF on the corpus
    vectorizer = TfidfVectorizer(stop_words='english')
    # If corpus is too small, TF-IDF might struggle, but it works for MVP
    try:
        tfidf_matrix = vectorizer.fit_transform(corpus_texts)
    except ValueError:
        # e.g., empty vocabulary
        pass
        
    for event in events:
        if not event.get('isEvent'):
            continue
            
        change = event['changePercent']
        direction_str = "jumped" if change > 0 else "dropped"
        magnitude_str = "sharply" if abs(change) > 1.0 else "slightly"
        
        # 3. Create a query based on the anomaly context
        # We query using directional words to find matching sentiment if possible
        # E.g. "dropped sharply fell decline negative"
        query_text = f"{symbol} {direction_str} {magnitude_str} "
        if change > 0:
            query_text += "gain surge rise positive beat growth"
        else:
            query_text += "fall drop decline negative miss pressure"
            
        # 4. Retrieve best match (Cosine Similarity)
        try:
            query_vec = vectorizer.transform([query_text])
            similarities = cosine_similarity(query_vec, tfidf_matrix).flatten()
            
            best_idx = np.argmax(similarities)
            best_score = similarities[best_idx]
            
            top_snippets = [corpus_snippets[best_idx]]
            best_text = top_snippets[0]['text']
        except Exception:
            # Fallback if TF-IDF fails
            top_snippets = [corpus_snippets[0]]
            best_text = top_snippets[0]['text']
            best_score = 0.5
            
        # 5. Generate Grounded Reason (Template based for MVP, backed by RAG)
        time_str = event['time'].split('T')[1][:5] # e.g. 09:30
        reason_str = f"At {time_str}, {symbol} {direction_str} {abs(change)}% — {best_text}"
        
        # Combine base anomaly score with RAG retrieval confidence
        rag_confidence = min(99, event['significanceScore'] * 0.5 + (best_score * 100) * 0.5)
        
        # 6. Generate Scenarios (Decision Intelligence)
        # We ensure observational phrasing to comply with "Not Financial Advice" guidelines
        if change > 0:
            bull = f"If momentum holds, {symbol} could test immediate resistance levels driven by this catalyst."
            base = f"Expect price stabilization near current levels as the market prices in the latest updates."
            bear = f"If profit-booking emerges, the initial surge might retrace back to the session's volume-weighted average."
        else:
            bull = f"If buying interest returns at these valuations, expect a potential rebound toward the opening price."
            base = f"The price action suggests consolidation at current support levels as the market digests the news."
            bear = f"Should selling pressure intensify further, {symbol} may test lower intraday support zones."
            
        event['reason'] = reason_str
        event['evidenceSnippets'] = top_snippets
        event['confidence'] = round(rag_confidence, 1)
        event['scenarios'] = {
            "bull": bull,
            "base": base,
            "bear": bear
        }
        
    return events
