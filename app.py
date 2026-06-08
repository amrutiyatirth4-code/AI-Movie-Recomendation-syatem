from flask import Flask, render_template, jsonify
import requests

app = Flask(__name__)

# Fixed TMDB API Key (removed the hyphen)
API_KEY = "6c5a9f351c88615fa766a054f7a2bbfd"

@app.route("/")
def home():
    return render_template("index.html")

@app.route("/movie/<name>")
def movie(name):
    url = f"https://api.themoviedb.org/3/search/movie?api_key={API_KEY}&query={name}"
    try:
        response = requests.get(url, timeout=10)
        data = response.json()
        return jsonify(data)
    except Exception as e:
        return jsonify({"error": str(e), "success": False}), 500

@app.route("/movie/<int:movie_id>/recommendations")
def recommendations(movie_id):
    url = f"https://api.themoviedb.org/3/movie/{movie_id}/recommendations?api_key={API_KEY}"
    try:
        response = requests.get(url, timeout=10)
        data = response.json()
        return jsonify(data)
    except Exception as e:
        return jsonify({"error": str(e), "success": False}), 500

if __name__ == "__main__":
    app.run(debug=True)