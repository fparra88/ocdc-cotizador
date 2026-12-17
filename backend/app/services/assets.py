"""Imágenes para el PDF: las incluidas en el proyecto ("default:") y las subidas ("upload:")."""
import re
import uuid
from pathlib import Path

from app.core.config import settings

DEFAULT_DIR = Path(__file__).resolve().parent / "pdf" / "default_assets"
NAME_RE = re.compile(r"^[A-Za-z0-9._-]+$")
MIME = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml"}
SVG_FORBIDDEN = re.compile(rb"<script|\bon[a-z]+\s*=|javascript:|<foreignObject|(?:xlink:)?href\s*=\s*[\"'](?!#)", re.I)


class AssetError(ValueError):
    pass


def uploads_dir() -> Path:
    d = Path(settings.STORAGE_DIR) / "uploads"
    d.mkdir(parents=True, exist_ok=True)
    return d


def resolve(ref: str) -> Path | None:
    """'default:x.png' / 'upload:x.png' → ruta del archivo, solo dentro de las carpetas permitidas."""
    kind, _, name = ref.partition(":")
    if not NAME_RE.match(name) or Path(name).suffix.lower() not in MIME:
        return None
    base = {"default": DEFAULT_DIR, "upload": uploads_dir()}.get(kind)
    if base is None:
        return None
    path = (base / name).resolve()
    if path.parent != base.resolve() or not path.is_file():
        return None
    return path


def mime_for(path: Path) -> str:
    return MIME[path.suffix.lower()]


def list_assets() -> list[dict]:
    out = [{"ref": f"default:{p.name}", "kind": "default", "name": p.name} for p in sorted(DEFAULT_DIR.iterdir())
           if p.suffix.lower() in MIME]
    out += [{"ref": f"upload:{p.name}", "kind": "upload", "name": p.name} for p in sorted(uploads_dir().iterdir())
            if p.suffix.lower() in MIME]
    return out


def detect_type(data: bytes) -> str | None:
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if data.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    head = data[:1024].lstrip().lower()
    if head.startswith(b"<svg") or (head.startswith(b"<?xml") and b"<svg" in data[:4096].lower()):
        return ".svg"
    return None


def save_upload(data: bytes) -> str:
    if len(data) > settings.MAX_UPLOAD_MB * 1024 * 1024:
        raise AssetError(f"La imagen supera {settings.MAX_UPLOAD_MB} MB")
    ext = detect_type(data)
    if not ext:
        raise AssetError("Formato no válido: usa PNG, JPG o SVG")
    if ext == ".svg" and SVG_FORBIDDEN.search(data):
        raise AssetError("El SVG contiene scripts o enlaces externos")
    name = f"{uuid.uuid4().hex}{ext}"
    (uploads_dir() / name).write_bytes(data)
    return f"upload:{name}"


def delete_upload(name: str) -> bool:
    path = resolve(f"upload:{name}")
    if not path:
        return False
    path.unlink()
    return True
