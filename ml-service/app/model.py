from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.ensemble import IsolationForest


def _vector(value: Any) -> np.ndarray | None:
    try:
        vector = np.asarray(value, dtype=np.float32)
    except (TypeError, ValueError):
        return None
    if vector.ndim != 1 or not vector.size or not np.isfinite(vector).all():
        return None
    return vector


def semantic_search(query: str, documents: list[dict[str, Any]]) -> list[dict[str, Any]]:
    usable = [d for d in documents if isinstance(d.get("text"), str) and d["text"].strip()]
    if not usable:
        return []
    corpus = [query, *[f"{d.get('name', '')}. {d['text']}" for d in usable]]
    matrix = TfidfVectorizer(stop_words="english", max_features=10000, ngram_range=(1, 2)).fit_transform(corpus)
    scores = cosine_similarity(matrix[0:1], matrix[1:]).ravel()
    ranked = sorted(zip(usable, scores), key=lambda item: float(item[1]), reverse=True)
    return [{"id": doc.get("id"), "name": doc.get("name"), "score": round(float(score), 4)} for doc, score in ranked[:10] if score > 0]


def semantic_search_vectors(query_embedding: list[float], documents: list[dict[str, Any]]) -> list[dict[str, Any]]:
    query = _vector(query_embedding)
    if query is None:
        return []
    usable = []
    vectors = []
    for document in documents:
        vector = _vector(document.get("embedding"))
        if vector is not None and len(vector) == len(query):
            usable.append(document)
            vectors.append(vector)
    if not usable:
        return []
    matrix = np.asarray(vectors, dtype=np.float32)
    scores = cosine_similarity(query.reshape(1, -1), matrix).ravel()
    best: dict[str, dict[str, Any]] = {}
    for doc, score in zip(usable, scores):
        key = str(doc.get("id", "")).split(":", 1)[0]
        candidate = {"id": key, "bestChunkId": doc.get("id"), "name": doc.get("name"), "score": round(float(score), 4)}
        if key not in best or candidate["score"] > best[key]["score"]:
            best[key] = candidate
    return sorted(best.values(), key=lambda item: item["score"], reverse=True)[:10]


def similar_documents(documents: list[dict[str, Any]]) -> list[dict[str, Any]]:
    usable = [d for d in documents if isinstance(d.get("text"), str) and d["text"].strip()]
    if len(usable) < 2:
        return []
    matrix = TfidfVectorizer(stop_words="english", max_features=10000, ngram_range=(1, 2)).fit_transform([d["text"] for d in usable])
    scores = cosine_similarity(matrix)
    pairs = []
    for left in range(len(usable)):
        for right in range(left + 1, len(usable)):
            if scores[left, right] >= 0.25:
                pairs.append({"first": {"id": usable[left].get("id"), "name": usable[left].get("name")}, "second": {"id": usable[right].get("id"), "name": usable[right].get("name")}, "similarity": round(float(scores[left, right]), 4)})
    return sorted(pairs, key=lambda item: item["similarity"], reverse=True)[:50]


def similar_vector_documents(documents: list[dict[str, Any]]) -> list[dict[str, Any]]:
    grouped: dict[str, dict[str, Any]] = {}
    for item in documents:
        embedding = _vector(item.get("embedding"))
        if embedding is None:
            continue
        file_id = str(item.get("id", "")).split(":", 1)[0]
        if not file_id:
            continue
        group = grouped.setdefault(file_id, {"id": file_id, "name": item.get("name"), "vectors": []})
        group["vectors"].append(embedding)
    docs = [d for d in grouped.values() if d["vectors"]]
    if len(docs) < 2:
        return []
    vectors = [np.mean(np.asarray(doc["vectors"], dtype=np.float32), axis=0) for doc in docs]
    scores = cosine_similarity(np.asarray(vectors))
    pairs = []
    for left in range(len(docs)):
        for right in range(left + 1, len(docs)):
            score = float(scores[left, right])
            if score >= 0.35:
                pairs.append({"first": {"id": docs[left]["id"], "name": docs[left]["name"]}, "second": {"id": docs[right]["id"], "name": docs[right]["name"]}, "similarity": round(score, 4)})
    return sorted(pairs, key=lambda item: item["similarity"], reverse=True)[:50]


def unusual_activity(events: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Flag outlying event sizes with IsolationForest when there is enough history.

    This is an explainable anomaly signal for a demo, not a fraud determination.
    """
    frame = pd.DataFrame(events)
    if frame.empty or "size" not in frame:
        return []
    frame["size"] = pd.to_numeric(frame["size"], errors="coerce").fillna(0).clip(lower=0)
    frame["hour"] = pd.to_numeric(frame.get("hour", pd.Series(np.zeros(len(frame)))), errors="coerce").fillna(0).clip(0, 23)
    if len(frame) < 5 or frame["size"].nunique() < 2:
        return []
    features = np.column_stack([np.log1p(frame["size"].to_numpy()), frame["hour"].to_numpy() / 23.0])
    model = IsolationForest(random_state=17, contamination="auto", n_estimators=100)
    model.fit(features)
    raw = model.decision_function(features)
    threshold = float(np.quantile(raw, 0.1))
    result = []
    for index, score in enumerate(raw):
        if score <= threshold:
            event = frame.iloc[index].to_dict()
            result.append({"event": event, "anomalyScore": round(float(max(0, -score)), 4), "reason": "This file activity differs from the recent size and time pattern."})
    return result
