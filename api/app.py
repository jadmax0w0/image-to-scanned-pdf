from __future__ import annotations

import base64
import json
from pathlib import Path

from flask import Flask, jsonify, request, send_from_directory

try:
    from api.image_transform import warp_perspective
    from api.scan_effect import scan_document
except ModuleNotFoundError:
    from image_transform import warp_perspective
    from scan_effect import scan_document

PROJECT_ROOT = Path(__file__).resolve().parents[1]
FRONTEND_DIST = PROJECT_ROOT / "dist"

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 12 * 1024 * 1024


def build_image_response(image_bytes: bytes, width: int, height: int, mime_type: str = "image/png"):
    image_data = base64.b64encode(image_bytes).decode("ascii")
    return jsonify(
        {
            "imageDataUrl": f"data:{mime_type};base64,{image_data}",
            "width": width,
            "height": height,
        }
    )


def has_frontend_dist() -> bool:
    return FRONTEND_DIST.exists() and FRONTEND_DIST.is_dir()


@app.after_request
def add_cors_headers(response):
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    response.headers["Access-Control-Allow-Methods"] = "GET,POST,OPTIONS"
    return response


@app.get("/health")
def health_check():
    return jsonify({"status": "ok"})


@app.get("/")
def serve_index():
    if not has_frontend_dist():
        return jsonify({"status": "ok", "message": "前端构建产物不存在，请先执行 npm run build"}), 200
    return send_from_directory(FRONTEND_DIST, "index.html")


@app.get("/<path:path>")
def serve_frontend(path: str):
    if not has_frontend_dist():
        return jsonify({"error": "前端构建产物不存在，请先执行 npm run build"}), 404

    target_file = FRONTEND_DIST / path
    if target_file.exists() and target_file.is_file():
        return send_from_directory(FRONTEND_DIST, path)

    return send_from_directory(FRONTEND_DIST, "index.html")


@app.route("/api/transform", methods=["POST", "OPTIONS"])
def transform_image():
    if request.method == "OPTIONS":
        return ("", 204)

    image_file = request.files.get("image")
    if image_file is None:
        return jsonify({"error": "请求中缺少图片文件字段 image"}), 400

    payload_raw = request.form.get("payload", "")
    if not payload_raw:
        return jsonify({"error": "请求中缺少 payload 参数"}), 400

    try:
        payload = json.loads(payload_raw)
        points = payload["points"]
        output_width = payload.get("outputWidth")
        output_height = payload.get("outputHeight")
        image_bytes = image_file.read()
        output_bytes, width, height = warp_perspective(
            image_bytes=image_bytes,
            points=points,
            output_width=output_width,
            output_height=output_height,
        )
    except (KeyError, TypeError, ValueError, json.JSONDecodeError) as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception as exc:
        return jsonify({"error": f"服务器处理失败: {exc}"}), 500

    return build_image_response(output_bytes, width, height, mime_type="image/jpeg")


@app.route("/api/scan", methods=["POST", "OPTIONS"])
def scan_image():
    if request.method == "OPTIONS":
        return ("", 204)

    image_file = request.files.get("image")
    if image_file is None:
        return jsonify({"error": "请求中缺少图片文件字段 image"}), 400

    payload_raw = request.form.get("payload", "{}")

    try:
        payload = json.loads(payload_raw)
        blur_size = payload.get("blurSize")
        image_bytes = image_file.read()
        output_bytes, width, height = scan_document(image_bytes=image_bytes, blur_size=blur_size)
    except (TypeError, ValueError, json.JSONDecodeError) as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception as exc:
        return jsonify({"error": f"服务器处理失败: {exc}"}), 500

    return build_image_response(output_bytes, width, height)


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
