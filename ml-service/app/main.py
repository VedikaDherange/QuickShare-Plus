from __future__ import annotations

import hmac
import os
import math

from flask import Flask, jsonify, request
from dotenv import load_dotenv
from werkzeug.exceptions import BadRequest

from app.model import semantic_search, semantic_search_vectors, similar_documents, similar_vector_documents
from app.anomaly import load_or_train_model, score_activity

load_dotenv()
app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 8 * 1024 * 1024
SECRET = os.getenv("ML_SERVICE_SECRET", "")
MAX_DOCUMENTS = max(1, int(os.getenv("MAX_DOCUMENTS", "100")))
ANOMALY_MODEL = load_or_train_model()


def valid_vector(value: object, length: int | None = None) -> bool:
    if not isinstance(value, list) or not value or (length is not None and len(value) != length):
        return False
    try:
        return all(math.isfinite(float(item)) for item in value)
    except (TypeError, ValueError):
        return False


@app.before_request
def authenticate_service():
    if request.path == "/health":
        return None
    provided = request.headers.get("x-service-token", "")
    if not SECRET or not hmac.compare_digest(provided, SECRET):
        return jsonify(error="Unauthorized service request"), 401
    return None


@app.errorhandler(BadRequest)
def invalid_json(_error):
    return jsonify(error="Invalid JSON request"), 400


@app.get("/health")
def health():
    return jsonify(status="ok", service="quickshare-plus-ml")


@app.post("/similarity/search")
def search():
    data = request.get_json(force=True)
    if not isinstance(data, dict):
        return jsonify(error="A JSON object is required"), 400
    query = str(data.get("query", "")).strip()
    docs = data.get("documents", [])
    if not isinstance(docs, list):
        return jsonify(error="query and documents are required"), 400
    if isinstance(data.get("queryEmbedding"), list):
        vector = data["queryEmbedding"]
        if not valid_vector(vector):
            return jsonify(error="queryEmbedding must contain finite numbers"), 400
        if len(docs) > MAX_DOCUMENTS * 100:
            return jsonify(error="Too many document chunks"), 413
        if any(not isinstance(item, dict) or not valid_vector(item.get("embedding"), len(vector)) for item in docs):
            return jsonify(error="Each document must contain a finite embedding with the query dimension"), 400
        return jsonify(results=semantic_search_vectors(data["queryEmbedding"], docs[:MAX_DOCUMENTS * 100]))
    if not query:
        return jsonify(error="query and documents are required"), 400
    return jsonify(results=semantic_search(query[:500], docs[:MAX_DOCUMENTS]))


@app.post("/similarity/pairs")
def pairs():
    data = request.get_json(force=True)
    if not isinstance(data, dict):
        return jsonify(error="A JSON object is required"), 400
    docs = data.get("documents", [])
    if not isinstance(docs, list):
        return jsonify(error="documents must be an array"), 400
    if len(docs) > MAX_DOCUMENTS * 100:
        return jsonify(error="Too many document chunks"), 413
    if docs and isinstance(docs[0], dict) and isinstance(docs[0].get("embedding"), list):
        if any(not isinstance(item, dict) or not valid_vector(item.get("embedding")) for item in docs):
            return jsonify(error="Each document must contain a finite embedding"), 400
        return jsonify(pairs=similar_vector_documents(docs[:MAX_DOCUMENTS * 100]))
    if any(not isinstance(item, dict) or not isinstance(item.get("text"), str) for item in docs):
        return jsonify(error="Each document must include text"), 400
    return jsonify(pairs=similar_documents(docs[:MAX_DOCUMENTS]))


@app.post("/anomaly/score")
@app.post("/activity/anomalies")
def anomalies():
    data = request.get_json(force=True)
    if not isinstance(data, dict):
        return jsonify(error="A JSON object is required"), 400
    events = data.get("events", [])
    if not isinstance(events, list):
        return jsonify(error="events must be an array"), 400
    if any(not isinstance(event, dict) for event in events):
        return jsonify(error="Each event must be an object"), 400
    if len(events) > 5000:
        return jsonify(error="Too many activity events"), 413
    return jsonify(anomalies=score_activity(events, ANOMALY_MODEL), baseline="deterministic synthetic activity data")


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.getenv("PORT", "8000")), debug=False)
