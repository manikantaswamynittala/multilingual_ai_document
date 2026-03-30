import csv
import io
import logging

from flask import Blueprint, jsonify, request

from services.summarization_service import generate_summary
from services.embedding_service import generate_embeddings
from storage.document_store import store_document
from utils.chunking import split_into_chunks
from utils.text_utils import local_extractive_summary


dataset_bp = Blueprint("dataset", __name__, url_prefix="/api")


@dataset_bp.route("/upload_dataset", methods=["POST"])
def upload_dataset():
    """
    Upload a CSV/TSV dataset of documents, summarize, generate embeddings, and store.
    """
    if "file" not in request.files:
        return jsonify({"error": "No file provided"}), 400

    file_obj = request.files["file"]
    train_ratio = float(request.form.get("train_ratio", 0.8))
    language = request.form.get("language", "English") or "English"

    try:
        raw = file_obj.read()
        text = raw.decode("utf-8", errors="ignore")
        sniffer = csv.Sniffer()
        try:
            dialect = sniffer.sniff(text[:4096])
            delim = dialect.delimiter
        except Exception:
            delim = "\t" if "\t" in text[:4096] else ","

        reader = csv.DictReader(io.StringIO(text), delimiter=delim)
        rows = list(reader)
    except Exception as e:
        logging.error(f"Failed to parse CSV: {e}")
        return jsonify({"error": "Failed to parse CSV file", "detail": str(e)}), 400

    if not rows:
        return jsonify({"error": "No rows found in dataset"}), 400

    stored_ids = []
    errors = []

    for idx, row in enumerate(rows):
        try:
            doc_text = (
                row.get("full_text")
                or row.get("simplified_text")
                or row.get("summary")
                or row.get("title")
                or ""
            ).strip()
            if not doc_text:
                errors.append({"row": idx, "reason": "No text field found"})
                continue

            try:
                summary_bundle = generate_summary(doc_text, language)
                summary = (
                    summary_bundle.get("summary")
                    if isinstance(summary_bundle, dict)
                    else (summary_bundle or "")
                )
            except Exception as e:
                logging.warning(f"Summary generation failed for row {idx}: {e}")
                summary = local_extractive_summary(doc_text, max_sentences=4)

            chunks = split_into_chunks(doc_text, chunk_size=300)
            embeddings = generate_embeddings(chunks)

            doc_id = store_document(
                text=doc_text,
                summary=summary,
                chunks=chunks,
                embeddings=embeddings,
                language=language,
            )
            stored_ids.append(doc_id)
        except Exception as e:
            logging.error(f"Failed to process row {idx}: {e}")
            errors.append({"row": idx, "reason": str(e)})

    try:
        total = len(stored_ids)
        split_idx = max(0, int(total * float(train_ratio)))
        train_ids = stored_ids[:split_idx]
        test_ids = stored_ids[split_idx:]
    except Exception:
        train_ids = stored_ids
        test_ids = []

    return (
        jsonify(
            {
                "totalRows": len(rows),
                "stored": len(stored_ids),
                "errors": errors,
                "trainCount": len(train_ids),
                "testCount": len(test_ids),
                "trainIds": train_ids,
                "testIds": test_ids,
            }
        ),
        200,
    )

