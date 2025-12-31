from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_bcrypt import Bcrypt
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt_identity
from pymongo import MongoClient
import traceback
import sys
import ollama

print("[1] Starting Flask app...")

app = Flask(__name__)
CORS(app)
bcrypt = Bcrypt(app)

print("[2] Configuring JWT...")
app.config["JWT_SECRET_KEY"] = "mysecret"
jwt = JWTManager(app)

print("[3] Connecting to MongoDB...")
try:
    client = MongoClient("mongodb://localhost:27017/")
    db = client["login-signup"]
    users_collection = db["users"]
    sentences_collection = db["sentences"]
    highlights_collection = db["highlights"]
    print("[3] MongoDB connected successfully.")
except Exception as e:
    print("[ERROR] MongoDB connection failed:", e)
    sys.exit(1)

# -----------------------
print("[4] Using Ollama for paraphrasing...")

def generate_paraphrase(text):
    
    try:
        response = ollama.chat(
            model="mistral",   
            messages=[{
                "role": "user",
                "content": f"Rewrite this in simpler words without changing meaning:\n\n{text}"
            }]
        )
        return response["message"]["content"].strip()
    except Exception as e:
        print("[ERROR] generate_paraphrase exception:", str(e))
        traceback.print_exc()
        return "Sorry, I couldn't generate a paraphrase."

print("[4] Ollama paraphraser ready.")

# -----------------------

@app.route("/signup", methods=["POST"])
def signup():
    data = request.json
    username = data.get("username")
    password = data.get("password")

    if not username or not password:
        return jsonify({"error": "username and password are required"}), 400

    if users_collection.find_one({"username": username}):
        return jsonify({"error": "User already exists"}), 400

    hashed_pw = bcrypt.generate_password_hash(password).decode("utf-8")
    users_collection.insert_one({"username": username, "password": hashed_pw})
    return jsonify({"message": "Signup successful"}), 201

@app.route("/login", methods=["POST"])
def login():
    data = request.json
    username = data.get("username")
    password = data.get("password")

    if not username or not password:
        return jsonify({"error": "username and password are required"}), 400

    user = users_collection.find_one({"username": username})
    if not user or not bcrypt.check_password_hash(user["password"], password):
        return jsonify({"error": "Invalid credentials"}), 401

    access_token = create_access_token(identity=username)
    return jsonify({"token": access_token}), 200

@app.route("/sentence", methods=["POST"])
@jwt_required()
def add_sentence():
    data = request.json
    sentence = data.get("sentence")
    if not sentence:
        return jsonify({"error": "No sentence provided"}), 400
    user = get_jwt_identity()
    inserted = sentences_collection.insert_one({"user": user, "sentence": sentence})
    return jsonify({"_id": str(inserted.inserted_id), "user": user, "sentence": sentence}), 201

@app.route("/sentence", methods=["GET"])
@jwt_required()
def get_sentences():
    all_sentences = []
    for doc in sentences_collection.find({}, {"_id": 1, "user": 1, "sentence": 1}):
        doc["_id"] = str(doc["_id"])
        all_sentences.append(doc)
    return jsonify(all_sentences), 200

@app.route("/sentence/<id>", methods=["DELETE"])
@jwt_required()
def delete_sentence(id):
    from bson import ObjectId
    user = get_jwt_identity()
    result = sentences_collection.delete_one({"_id": ObjectId(id), "user": user})
    if result.deleted_count == 1:
        return jsonify({"message": "Sentence deleted"}), 200
    return jsonify({"error": "Sentence not found or not owned by user"}), 404

@app.route("/highlight", methods=["POST"])
@jwt_required()
def add_highlight():
    try:
        data = request.json
        sentence_id = data.get("sentence_id")
        highlighted_text = data.get("highlighted_text")
        user = get_jwt_identity()

        if not sentence_id or not highlighted_text:
            return jsonify({"error": "sentence_id and highlighted_text are required"}), 400

        paraphrase = generate_paraphrase(highlighted_text)

        highlights_collection.insert_one({
            "user": user,
            "sentence_id": sentence_id,
            "highlighted_text": highlighted_text,
            "paraphrase": paraphrase
        })
        return jsonify({"message": "Highlight added successfully!", "paraphrase": paraphrase}), 201
    except Exception as e:
        print("[CRITICAL ERROR] Unhandled exception in add_highlight:", e)
        traceback.print_exc()
        return jsonify({"error": "Internal server error"}), 500

@app.route("/highlight", methods=["GET"])
@jwt_required()
def get_highlights():
    user = get_jwt_identity()
    all_highlights = []
    for doc in highlights_collection.find({"user": user}, {"_id": 1, "sentence_id": 1, "highlighted_text": 1, "paraphrase": 1}):
        doc["_id"] = str(doc["_id"])
        all_highlights.append(doc)
    return jsonify(all_highlights), 200

@app.route("/paraphrase", methods=["POST"])
@jwt_required()
def paraphrase_text():
    data = request.json
    text = data.get("text", "")
    if not text:
        return jsonify({"error": "No text provided"}), 400

    paraphrase = generate_paraphrase(text)
    return jsonify({"original": text, "paraphrase": paraphrase}), 200

if __name__ == "__main__":
    print("[5] Starting Flask server...")
    app.run(port=5000, debug=True, use_reloader=False)
