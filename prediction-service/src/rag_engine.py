"""
Lightweight RAG Engine using Ephemeral ChromaDB and Google-GenAI SDK.

Features:
1. In-memory ChromaDB vector store (EphemeralClient).
2. Gemini text-embedding-004 integration via google-genai SDK, with deterministic fallback.
3. Document chunking and metadata tracking.
4. Causal evidence retrieval filtered by asset ticker symbol.
"""

from __future__ import annotations

import hashlib
import logging
import os
import re
from typing import Any, Dict, List, Optional, Sequence, Union

import chromadb
from chromadb.api.types import Documents, EmbeddingFunction, Embeddings

logger = logging.getLogger(__name__)

# Sample filing and financial news templates for realistic evidence retrieval
DEFAULT_EVIDENCE_CORPUS = {
    "AAPL": [
        "Form 10-Q Item 2: Services revenue reached an all-time quarterly record of $24.2B, up 12% year-over-year, driven by paid subscriptions surpassing 1 billion across enterprise and consumer services.",
        "Form 10-Q Note 4 (Segment Analysis): Greater China revenue contracted by 6.5% due to aggressive foreign currency headwinds and localized competition in premium smartphone tiers.",
        "Market Intelligence Wire: Enterprise deployment of Apple Intelligence across Fortune 500 corporate pilots expanded by 35% in Q3, strengthening commercial device replacement cycles.",
        "Form 10-K Item 1A (Risk Factors): Operating margins remain sensitive to global supply chain concentration and lead-time volatility in advanced 3nm semiconductor packaging nodes.",
        "Corporate Financial Disclosure: Apple declared an 8% increase in quarterly cash dividends alongside an additional $110 billion share repurchase authorization program.",
        "Regulatory Monitor: The Department of Justice antitrust complaint alleging smartphone platform exclusivity continues into discovery; legal counsel anticipates protracted timelines.",
    ],
    "RELIANCE.NS": [
        "BSE/NSE Filing (Financial Results): Jio Platforms EBITDA expanded 17.8% year-over-year to INR 15,240 crore, supported by accelerated 5G True 5G network subscriber monetization and enterprise fiber.",
        "Investor Presentation: Reliance Retail gross revenue grew by 19% YoY, driven by aggressive tier-2 and tier-3 store footprint rollouts and accelerated grocery omni-channel integration.",
        "Petrochemical Division Update: Oil-to-Chemicals (O2C) segment margins encountered downward pressure due to softened global fuel cracks and elevated downstream shipping freight premiums.",
        "Annual General Meeting Excerpt: Reliance New Energy committed INR 75,000 crore toward green hydrogen electrolyzer gigafactories and integrated photovoltaic solar wafer manufacturing in Gujarat.",
        "Regulatory & Tariff Filing: Telecom tariff recalibration across industry peers is anticipated to expand operating blended ARPU from INR 181 to above INR 200 over the subsequent two quarters.",
    ],
    "DEFAULT": [
        "Quarterly Financial Statement: Operating cash flows increased by 14% year-over-year, reflecting improved working capital management and disciplined fixed-cost containment.",
        "Strategic Growth Outlook: Management reiterated full-year operating guidance, citing robust enterprise demand and margin expansion in higher-value subscription product tiers.",
        "Supply Chain & Risk Disclosure: Freight logistics constraints and component procurement inflation pose moderate near-term margin friction across international distribution hubs.",
        "Capital Allocation Policy: Board approved ongoing open-market equity share repurchases and sustained dividend payouts supported by conservative debt-to-equity leverage ratios.",
    ],
}


class GeminiEmbeddingFunction(EmbeddingFunction[Documents]):
    """
    Embedding function leveraging Google-GenAI SDK (text-embedding-004)
    with a deterministic fallback for offline and non-API environments.
    """

    def __init__(
        self,
        api_key: Optional[str] = None,
        model_name: str = "text-embedding-004",
        dim: int = 768,
    ) -> None:
        self.api_key = api_key or os.getenv("GEMINI_API_KEY")
        self.model_name = model_name
        self.dim = dim
        self._client: Optional[Any] = None

        if self.api_key:
            try:
                from google import genai
                self._client = genai.Client(api_key=self.api_key)
                logger.info("GeminiEmbeddingFunction initialized with google-genai client.")
            except Exception as e:
                logger.warning(f"Could not initialize google-genai Client: {e}. Falling back to deterministic embeddings.")

    def name(self) -> str:
        """Name of the embedding function for ChromaDB configuration."""
        return "gemini_embedding_function"

    def get_config(self) -> Dict[str, Any]:
        """Configuration dictionary for ChromaDB serialization."""
        return {"model_name": self.model_name, "dim": self.dim}

    def _deterministic_embedding(self, text: str) -> List[float]:
        """Generate normalized deterministic dense vector from text tokens."""
        vec = [0.0] * self.dim
        tokens = re.findall(r"\w+", text.lower())
        if not tokens:
            vec[0] = 1.0
            return vec

        for idx, token in enumerate(tokens):
            h = int(hashlib.sha256(token.encode("utf-8")).hexdigest()[:8], 16)
            pos = h % self.dim
            weight = 1.0 / (1.0 + (idx * 0.05))
            vec[pos] += weight

        # L2 normalization
        norm = sum(x * x for x in vec) ** 0.5
        if norm > 0:
            vec = [x / norm for x in vec]
        return vec

    def __call__(self, input: Documents) -> Embeddings:
        """Embed a list of documents into float vectors."""
        if self._client is not None:
            try:
                response = self._client.models.embed_content(
                    model=self.model_name,
                    contents=list(input),
                )
                embeddings = [e.values for e in response.embeddings]
                return embeddings
            except Exception as exc:
                logger.warning(f"Gemini API embed_content failed: {exc}. Using deterministic fallback.")

        # Deterministic fallback
        return [self._deterministic_embedding(doc) for doc in input]


class RAGEngine:
    """
    In-memory vector search engine for financial news and regulatory filings.
    """

    def __init__(
        self,
        collection_name: str = "stock_evidence",
        api_key: Optional[str] = None,
    ) -> None:
        self.client = chromadb.EphemeralClient()
        self.embedding_fn = GeminiEmbeddingFunction(api_key=api_key)
        self.collection = self.client.get_or_create_collection(
            name=collection_name,
            embedding_function=self.embedding_fn,
        )
        logger.info(f"RAGEngine initialized with EphemeralClient (Collection='{collection_name}').")

    def chunk_text(self, text: str, max_chunk_words: int = 60) -> List[str]:
        """
        Split narrative text into coherent sentence-based chunks.
        """
        sentences = re.split(r"(?<=[.!?]) +", text.strip())
        chunks: List[str] = []
        current_chunk: List[str] = []
        current_words = 0

        for sentence in sentences:
            sentence = sentence.strip()
            if not sentence:
                continue
            words = len(sentence.split())
            if current_words + words > max_chunk_words and current_chunk:
                chunks.append(" ".join(current_chunk))
                current_chunk = [sentence]
                current_words = words
            else:
                current_chunk.append(sentence)
                current_words += words

        if current_chunk:
            chunks.append(" ".join(current_chunk))

        return chunks if chunks else [text]

    def ingest_documents(
        self,
        texts: Sequence[str],
        metadata: Sequence[Dict[str, Any]],
        ticker: Optional[str] = None,
    ) -> int:
        """
        Chunk and index narrative documents into the ChromaDB collection.

        Args:
            texts: List of article or filing text blocks.
            metadata: Corresponding metadata dictionaries for each text.
            ticker: Optional ticker symbol to enforce in metadata.

        Returns:
            Total number of ingested chunks.
        """
        all_chunks: List[str] = []
        all_metas: List[Dict[str, Any]] = []
        all_ids: List[str] = []

        for doc_idx, (text, meta) in enumerate(zip(texts, metadata)):
            symbol = (ticker or meta.get("ticker", "UNKNOWN")).upper().strip()
            chunks = self.chunk_text(text)

            for chunk_idx, chunk in enumerate(chunks):
                chunk_id = f"{symbol}_{doc_idx}_{chunk_idx}_{hashlib.md5(chunk.encode()).hexdigest()[:6]}"
                chunk_meta = dict(meta)
                chunk_meta["ticker"] = symbol
                chunk_meta["chunk_id"] = chunk_id
                chunk_meta["length"] = len(chunk)

                all_chunks.append(chunk)
                all_metas.append(chunk_meta)
                all_ids.append(chunk_id)

        if all_chunks:
            self.collection.add(
                ids=all_ids,
                documents=all_chunks,
                metadatas=all_metas,
            )
            logger.info(f"Ingested {len(all_chunks)} chunks for symbol '{ticker or 'MULTI'}'.")

        return len(all_chunks)

    def ensure_ticker_corpus(self, ticker: str) -> None:
        """Ensure the vector collection contains baseline filing/news context for the ticker."""
        clean_ticker = ticker.upper().strip()
        existing = self.collection.get(where={"ticker": clean_ticker})
        if existing and existing["ids"]:
            return  # Already populated

        # Seed with default corpus
        docs = DEFAULT_EVIDENCE_CORPUS.get(clean_ticker, DEFAULT_EVIDENCE_CORPUS["DEFAULT"])
        metas = [{"ticker": clean_ticker, "source": "regulatory_and_news_wire"} for _ in docs]
        self.ingest_documents(docs, metas, ticker=clean_ticker)

    def retrieve_evidence(
        self,
        ticker: str,
        query: str,
        top_k: int = 3,
    ) -> List[str]:
        """
        Retrieve the top-k most relevant evidence text chunks for a given asset.

        Args:
            ticker: Stock ticker symbol.
            query: Semantic search query (e.g. catalysts, revenue, margin risks).
            top_k: Number of chunks to return.

        Returns:
            List of verbatim text chunks.
        """
        clean_ticker = ticker.upper().strip()
        self.ensure_ticker_corpus(clean_ticker)

        query_results = self.collection.query(
            query_texts=[query],
            n_results=top_k,
            where={"ticker": clean_ticker},
        )

        docs = query_results.get("documents", [[]])[0]
        if not docs:
            # Fallback without where filter if needed
            fallback_res = self.collection.query(query_texts=[query], n_results=top_k)
            docs = fallback_res.get("documents", [[]])[0]

        logger.info(f"Retrieved {len(docs)} evidence chunks for '{clean_ticker}' (query: '{query}').")
        return docs


# Global default instance and top-level convenience functions
_DEFAULT_RAG_ENGINE = RAGEngine()


def ingest_documents(
    texts: Sequence[str],
    metadata: Sequence[Dict[str, Any]],
    ticker: Optional[str] = None,
) -> int:
    """Convenience function to chunk and ingest documents using default RAGEngine."""
    return _DEFAULT_RAG_ENGINE.ingest_documents(texts, metadata, ticker=ticker)


def retrieve_evidence(
    ticker: str,
    query: str,
    top_k: int = 3,
) -> List[str]:
    """Convenience function to retrieve top-k evidence chunks using default RAGEngine."""
    return _DEFAULT_RAG_ENGINE.retrieve_evidence(ticker, query, top_k=top_k)
