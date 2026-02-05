from flask import Flask, request, jsonify
from flask_cors import CORS
import os
import io
import logging
from dotenv import load_dotenv

# Optional dependencies
try:
    import PyPDF2
except Exception:
    PyPDF2 = None

try:
    import docx
except Exception:
    docx = None

try:
    import openai
except Exception:
    openai = None

try:
    import requests
except Exception:
    requests = None
    HTTPAdapter = None
    Retry = None
else:
    try:
        from requests.adapters import HTTPAdapter
        from urllib3.util.retry import Retry
    except Exception:
        HTTPAdapter = None
        Retry = None

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})

# Added: limit uploads and basic logging
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16 MB
logging.basicConfig(level=logging.INFO)

load_dotenv()  # load .env if present (do NOT commit .env to repo)
OPENAI_KEY = ""
if openai and OPENAI_KEY:
    openai.api_key = OPENAI_KEY
else:
    logging.info("#")

# Ollama Configuration for Local AI
OLLAMA_URL = os.getenv("OLLAMA_API_URL", "http://localhost:11434/api/generate")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "mistral")
# Debugging toggle: set OLLAMA_DEBUG=1 in .env to write prompts/responses to server/ollama_debug.log
OLLAMA_DEBUG = os.getenv("OLLAMA_DEBUG", "0") in ("1","true","True")

def extract_text_from_file(file_storage):
    # Ensure reading from start
    try:
        file_storage.stream.seek(0)
    except Exception:
        pass
    data = file_storage.read()
    filename = (file_storage.filename or "").lower()

    # try plain text first for .txt
    if filename.endswith(".txt"):
        try:
            return data.decode("utf-8", errors="ignore")
        except Exception:
            pass

    # pdf handling
    if filename.endswith(".pdf") and PyPDF2:
        try:
            reader = PyPDF2.PdfReader(io.BytesIO(data))
            pages = []
            for p in reader.pages:
                text = p.extract_text() or ""
                pages.append(text)
            return "\n".join(pages)
        except Exception as e:
            logging.warning("PDF extraction failed: %s", e)

    # docx handling
    if filename.endswith(".docx") and docx:
        try:
            doc = docx.Document(io.BytesIO(data))
            return "\n".join(p.text for p in doc.paragraphs)
        except Exception as e:
            logging.warning("DOCX extraction failed: %s", e)

    # fallback: attempt utf-8 decode
    try:
        return data.decode("utf-8", errors="ignore")
    except Exception:
        return ""

def call_ollama_summary(text, language="English"):
    """Generate summary using local Ollama model"""
    if not requests:
        return "Error: requests library not installed"

    prompt = f"Summarize the following document in concise bullet points in {language}:\n\n{text[:3000]}"
    session = requests.Session()
    if HTTPAdapter and Retry:
        retries = Retry(total=3, backoff_factor=0.5, status_forcelist=[429,500,502,503,504], allowed_methods=frozenset(["POST"]))
        session.mount("http://", HTTPAdapter(max_retries=retries))
        session.mount("https://", HTTPAdapter(max_retries=retries))

    logging.info("Ollama summary request: prompt_length=%d", len(prompt))
    try:
        resp = session.post(
            OLLAMA_URL,
            json={
                "model": OLLAMA_MODEL,
                "prompt": prompt,
                "stream": False
            },
            timeout=30
        )
        resp.raise_for_status()
        data = resp.json()
        logging.info("Ollama summary response: status=%s, resp_len=%d", resp.status_code, len(str(data)))
        # Optionally write full prompt/response to debug file
        try:
            if OLLAMA_DEBUG:
                with open(os.path.join(os.path.dirname(__file__), "ollama_debug.log"), "a", encoding="utf-8") as fh:
                    fh.write("--- SUMMARY REQUEST ---\n")
                    fh.write(prompt + "\n\n")
                    fh.write("--- SUMMARY RESPONSE ---\n")
                    fh.write(str(data) + "\n\n")
        except Exception:
            pass
        return data.get("response", "")
    except requests.exceptions.ReadTimeout:
        logging.exception("Ollama summary call timed out")
        return "Ollama Error: timeout"
    except Exception as e:
        logging.exception("Ollama summary call failed")
        return f"Ollama Error: {str(e)}"
    finally:
        try:
            session.close()
        except Exception:
            pass

def call_ollama_answer(question, document, language="English"):
    """Answer question using local Ollama model"""
    if not requests:
        return "Error: requests library not installed"

    system = "You are an assistant that MUST answer only using the provided document. If the answer is not present in the document, say you don't know. Keep answers concise."
    prompt = f"{system}\n\nDocument (for reference):\n{document[:3000]}\n\nQuestion: {question}\nAnswer in {language}."

    session = requests.Session()
    if HTTPAdapter and Retry:
        retries = Retry(total=3, backoff_factor=0.5, status_forcelist=[429,500,502,503,504], allowed_methods=frozenset(["POST"]))
        session.mount("http://", HTTPAdapter(max_retries=retries))
        session.mount("https://", HTTPAdapter(max_retries=retries))

    logging.info("Ollama answer request: question_len=%d, doc_len=%d", len(question), len(document))
    try:
        resp = session.post(
            OLLAMA_URL,
            json={
                "model": OLLAMA_MODEL,
                "prompt": prompt,
                "stream": False
            },
            timeout=30
        )
        resp.raise_for_status()
        data = resp.json()
        logging.info("Ollama answer response: status=%s, resp_len=%d", resp.status_code, len(str(data)))
        try:
            if OLLAMA_DEBUG:
                with open(os.path.join(os.path.dirname(__file__), "ollama_debug.log"), "a", encoding="utf-8") as fh:
                    fh.write("--- ANSWER REQUEST ---\n")
                    fh.write(prompt + "\n\n")
                    fh.write("--- ANSWER RESPONSE ---\n")
                    fh.write(str(data) + "\n\n")
        except Exception:
            pass
        return data.get("response", "")
    except requests.exceptions.ReadTimeout:
        logging.exception("Ollama answer call timed out")
        return "Ollama Error: timeout"
    except Exception as e:
        logging.exception("Ollama answer call failed")
        return f"Ollama Error: {str(e)}"
    finally:
        try:
            session.close()
        except Exception:
            pass

def call_openai_summary(text, language="English"):
    if not openai or not OPENAI_KEY:
        # Avoid sending uploaded documents (e.g., PDFs) to Ollama for summarization.
        # Provide a simple local fallback summary instead.
        return "Auto-summary (no OpenAI key):\n" + (text[:800] + "..." if len(text) > 800 else text)
    try:
        prompt = f"Summarize the following document in concise bullet points in {language}:\n\n{text[:3000]}"
        resp = openai.ChatCompletion.create(
            model="gpt-3.5-turbo",
            messages=[{"role":"system","content":"You are a helpful assistant who summarizes documents."},
                      {"role":"user","content":prompt}],
            max_tokens=500,
            temperature=0.2,
        )
        return resp.choices[0].message.content.strip()
    except Exception as e:
        logging.exception("OpenAI summary call failed")
        return f"Summary error (model call failed): {str(e)}"

def call_openai_answer(question, document, language="English"):
    if not openai or not OPENAI_KEY:
        return call_ollama_answer(question, document, language)
    try:
        system = (
            "You are an assistant that MUST answer only using the provided document. "
            "If the answer is not present in the document, say you don't know. Keep answers concise."
        )
        user_prompt = f"Document (for reference):\n{document[:3000]}\n\nQuestion: {question}\nAnswer in {language}."
        resp = openai.ChatCompletion.create(
            model="gpt-3.5-turbo",
            messages=[{"role":"system","content":system}, {"role":"user","content":user_prompt}],
            max_tokens=700,
            temperature=0.0,
        )
        return resp.choices[0].message.content.strip()
    except Exception as e:
        logging.exception("OpenAI answer call failed")
        return f"Answer error (model call failed): {str(e)}"

@app.errorhandler(413)
def request_entity_too_large(error):
    return jsonify({"error": "File too large (max 16MB)"}), 413

@app.route("/api/upload_summary", methods=["POST"])
def upload_summary():
    if "file" not in request.files:
        return jsonify({"error": "No file provided"}), 400
    f = request.files["file"]
    try:
        text = extract_text_from_file(f)
    except Exception as e:
        logging.exception("Failed to extract text from uploaded file")
        return jsonify({"error": "Failed to read file", "detail": str(e)}), 500

    if not text:
        return jsonify({"error": "Could not extract text from file"}), 400

    lang = request.form.get("language") or request.args.get("language") or "English"
    try:
        summary = call_openai_summary(text, language=lang)
    except Exception as e:
        logging.exception("Summary generation error")
        summary = f"Summary error: {str(e)}"
    return jsonify({"summary": summary, "text": text})

@app.route("/api/ask", methods=["POST"])
def ask():
    data = request.get_json() or {}
    question = data.get("question", "").strip()
    document = data.get("document", "")
    language = data.get("language", "English")
    if not question or not document:
        return jsonify({"error": "Missing question or document"}), 400
    try:
        answer = call_openai_answer(question, document, language=language)
    except Exception as e:
        logging.exception("Ask route error")
        return jsonify({"error": "Model error: " + str(e)}), 500
    return jsonify({"answer": answer})

@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok"}), 200

@app.route("/api/key_status", methods=["GET"])
def key_status():
    """Return whether an OpenAI API key is configured on the server (no key value returned)."""
    return jsonify({"has_key": bool(OPENAI_KEY)}), 200

@app.after_request
def add_cors_headers(response):
    # Ensure CORS headers are present on every response (helps browser diagnostics)
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type,Authorization"
    response.headers["Access-Control-Allow-Methods"] = "GET,POST,OPTIONS"
    return response

if __name__ == "__main__":
    logging.info("Starting server on 0.0.0.0:5000")
    app.run(host="0.0.0.0", port=5000, debug=True)
