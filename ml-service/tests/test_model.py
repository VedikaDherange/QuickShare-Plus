import unittest
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.model import semantic_search, semantic_search_vectors, similar_vector_documents
from app.anomaly import FEATURES, score_activity, synthetic_baseline, train_model
from app import main as api


class ModelTests(unittest.TestCase):
    def test_tfidf_search_ranks_relevant_document(self):
        result = semantic_search("secure cloud files", [
            {"id": "a", "name": "Storage", "text": "Secure cloud file storage and encryption"},
            {"id": "b", "name": "Cooking", "text": "A recipe for baked bread"},
        ])
        self.assertEqual(result[0]["id"], "a")

    def test_embedding_search_returns_file_level_results(self):
        result = semantic_search_vectors([1.0, 0.0], [
            {"id": "doc-a:0", "name": "A", "embedding": [0.9, 0.1]},
            {"id": "doc-b:0", "name": "B", "embedding": [0.0, 1.0]},
        ])
        self.assertEqual(result[0]["id"], "doc-a")

    def test_similar_document_pairs_are_ranked(self):
        pairs = similar_vector_documents([
            {"id": "doc-a:0", "name": "A", "embedding": [1.0, 0.0]},
            {"id": "doc-b:0", "name": "B", "embedding": [0.95, 0.05]},
        ])
        self.assertEqual(len(pairs), 1)
        self.assertGreater(pairs[0]["similarity"], 0.9)

    def test_anomaly_baseline_is_reproducible_synthetic_data(self):
        self.assertTrue(synthetic_baseline().equals(synthetic_baseline()))
        self.assertEqual(list(synthetic_baseline().columns), FEATURES)

    def test_isolation_forest_flags_extreme_activity_features(self):
        model = train_model()
        result = score_activity([{"timestamp": "2026-01-01T12:00:00Z", "upload_count": 80, "download_count": 120, "delete_count": 35, "failed_login_count": 20, "share_count": 40, "bytes_uploaded": 5e10, "hour": 3}], model)
        self.assertEqual(len(result), 1)
        self.assertGreater(result[0]["anomalyScore"], 0)

    def test_anomaly_scorer_ignores_invalid_activity_values(self):
        self.assertEqual(score_activity([{"upload_count": "bad", "hour": 2}], train_model()), [])

    def test_service_health_is_public_but_inference_requires_shared_secret(self):
        client = api.app.test_client()
        previous = api.SECRET
        api.SECRET = "unit-test-secret"
        try:
            self.assertEqual(client.get("/health").status_code, 200)
            self.assertEqual(client.post("/similarity/search", json={"query": "x", "documents": []}).status_code, 401)
            response = client.post("/similarity/search", headers={"x-service-token": "unit-test-secret"}, json={"queryEmbedding": [1.0, 0.0], "documents": [{"id": "file-a:0", "embedding": [0.9, 0.1], "name": "A"}]})
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json["results"][0]["bestChunkId"], "file-a:0")
        finally:
            api.SECRET = previous

    def test_similarity_endpoint_rejects_invalid_vectors(self):
        client = api.app.test_client()
        previous = api.SECRET
        api.SECRET = "unit-test-secret"
        try:
            response = client.post("/similarity/search", headers={"x-service-token": "unit-test-secret"}, json={"queryEmbedding": [float("nan")], "documents": []})
            self.assertEqual(response.status_code, 400)
        finally:
            api.SECRET = previous

    def test_anomaly_endpoint_requires_service_auth_and_scores_valid_payload(self):
        client = api.app.test_client()
        previous = api.SECRET
        api.SECRET = "unit-test-secret"
        event = {"timestamp": "2026-01-01T03:00:00Z", "hour": 3, "upload_count": 50, "download_count": 0, "delete_count": 0, "failed_login_count": 0, "share_count": 0, "bytes_uploaded": 5e10}
        try:
            self.assertEqual(client.post("/anomaly/score", json={"events": [event]}).status_code, 401)
            response = client.post("/anomaly/score", headers={"x-service-token": "unit-test-secret"}, json={"events": [event]})
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json["baseline"], "deterministic synthetic activity data")
        finally:
            api.SECRET = previous


if __name__ == "__main__":
    unittest.main()
