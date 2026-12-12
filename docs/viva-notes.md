# QuickShare+ viva notes

## Why split the application into three services?

React handles the browser interface. Express owns authentication, database access, file permissions, encryption, storage, and calls to AI. Flask is isolated so the Python similarity and anomaly code can evolve without coupling it to the Node API.

## How does AES-256-GCM protect files?

AES-256-GCM encrypts the file bytes using a 256-bit secret key and a fresh random 12-byte nonce. It also creates an authentication tag. During download, the API checks that tag while decrypting; changed ciphertext or incorrect metadata fails rather than returning corrupted bytes. The key is loaded from the API environment and never sent to the browser or stored with MongoDB file metadata.

## How does OTP authentication work?

Registration stores a bcrypt password hash, sends a six-digit code, and keeps only a SHA-256 hash of that code with a ten-minute expiry and attempt counter. The API grants a JWT only after a valid code. Login first checks the password and then applies the same second step.

## How does RAG work?

The API decrypts only the user-selected or user-owned PDF/text documents for the requested operation. It extracts text, splits it into overlapping chunks, generates Gemini embeddings, and asks the Flask service to rank chunks by cosine similarity to the question. The highest-ranked chunks become context for Gemini, which is told to answer from that context and admit when it cannot find the answer.

## What AI document tools are available?

Text-based PDFs and text files can be summarized in short, detailed, key-point, or simple-language styles. If a PDF contains no extractable text, the API can request OCR from Gemini for scanned PDFs up to 15 MB. From the file’s AI tools, a user can also request a suggested category and tags, plus action items and key dates explicitly stated in the document. The API stores these insights against the file checksum and reuses them until the file content changes. The AI analysis is on demand, not automatically run for every upload.

## What do the ML algorithms do?

- TF-IDF converts documents to weighted word vectors, then cosine similarity finds documents with related vocabulary.
- Gemini embedding vectors encode meaning, so cosine similarity can find relevant chunks even when the query uses different words.
- Isolation Forest finds activity points that are unusual compared with historical file sizes and times. It is a learning/demo feature and needs real, consented activity records before it can provide useful alerts.
