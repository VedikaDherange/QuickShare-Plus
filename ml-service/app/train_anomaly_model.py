"""Train and save the deterministic baseline model used by the anomaly API."""

from app.anomaly import MODEL_PATH, load_or_train_model


if __name__ == "__main__":
    load_or_train_model()
    print(f"Saved anomaly model to {MODEL_PATH}")
