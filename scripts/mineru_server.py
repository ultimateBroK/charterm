import base64
import os
import shutil
import subprocess
import tempfile
import uuid
from typing import Optional
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

app = FastAPI(title="MinerU Local OCR Server", version="2.0.0")

class ParseRequest(BaseModel):
    image_base64: Optional[str] = None
    file_path: Optional[str] = None

@app.get("/health")
def health_check():
    # Check if mineru command is installed
    mineru_installed = shutil.which("mineru") is not None or shutil.which("magic-pdf") is not None
    return {"status": "ok", "mineru_installed": mineru_installed}

@app.post("/parse")
def parse_image(req: ParseRequest):
    if not req.image_base64 and not req.file_path:
        raise HTTPException(status_code=400, detail="Must provide either image_base64 or file_path")

    with tempfile.TemporaryDirectory() as tmp_dir:
        input_file = None
        if req.image_base64:
            # Handle base64 string (strip data:image/png;base64, header if present)
            b64_data = req.image_base64
            if "," in b64_data:
                b64_data = b64_data.split(",", 1)[1]
            try:
                img_bytes = base64.b64decode(b64_data)
            except Exception as e:
                raise HTTPException(status_code=400, detail=f"Invalid base64 encoding: {e}")
            
            input_file = os.path.join(tmp_dir, f"input_{uuid.uuid4().hex[:8]}.png")
            with open(input_file, "wb") as f:
                f.write(img_bytes)
        else:
            if not os.path.exists(req.file_path):
                raise HTTPException(status_code=404, detail="Specified file_path not found")
            input_file = req.file_path

        output_dir = os.path.join(tmp_dir, "output")
        os.makedirs(output_dir, exist_ok=True)

        # Detect CLI command: prefer 'mineru', fallback to 'magic-pdf'
        cmd_bin = shutil.which("mineru") or shutil.which("magic-pdf")
        if not cmd_bin:
            raise HTTPException(
                status_code=500,
                detail="MinerU binary ('mineru' or 'magic-pdf') is not installed or not found on PATH."
            )

        cmd = [cmd_bin, "-b", "pipeline", "-m", "ocr", "-p", input_file, "-o", output_dir]
        env = os.environ.copy()
        env["MINERU_BACKEND"] = "pipeline"
        env["MAGIC_PDF_BACKEND"] = "pipeline"
        env["MINERU_DEVICE"] = "cpu"
        env["CUDA_VISIBLE_DEVICES"] = ""
        
        try:
            res = subprocess.run(cmd, capture_output=True, text=True, timeout=120, env=env)
            if res.returncode != 0:
                # Log stderr if execution failed
                print(f"[MinerU Server Error] CLI failed: {res.stderr}")
        except subprocess.TimeoutExpired:
            raise HTTPException(status_code=504, detail="MinerU processing timed out (120s limit)")
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Failed to execute MinerU CLI: {e}")

        # Find extracted .md file in output_dir
        markdown_content = ""
        for root, _, files in os.walk(output_dir):
            for file in files:
                if file.endswith(".md"):
                    with open(os.path.join(root, file), "r", encoding="utf-8", errors="ignore") as f:
                        markdown_content += f.read() + "\n\n"

        if not markdown_content.strip():
            # Fallback text if markdown is empty or command failed
            return {
                "success": False,
                "markdown": "",
                "error": "No markdown content extracted by MinerU.",
                "raw_output": res.stdout or res.stderr
            }

        return {
            "success": True,
            "markdown": markdown_content.strip(),
            "error": None
        }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8020)
