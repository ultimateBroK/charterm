#!/usr/bin/env python3
"""
Lightweight libcurl WebSocket bridge for Propr.xyz.
Uses system libcurl.so.4 (OpenSSL TLS stack) so WSS handshakes match system curl
when Node/Bun TLS fingerprints are blocked at the Cloudflare edge.

Reads one JSON config line from stdin:
  {"url": "wss://api.propr.xyz/ws", "headers": {"X-API-Key": "...", ...}}
Emits NDJSON events to stdout:
  {"type": "open"}
  {"type": "message", "data": "..."}
  {"type": "error", "status": 403, "message": "..."}
  {"type": "close", "code": 1000, "reason": "..."}
"""

from __future__ import annotations

import ctypes
import ctypes.util
import json
import os
import sys
import threading
import time

CURLOPT_URL = 10002
CURLOPT_ERRORBUFFER = 10010
CURLOPT_USERAGENT = 10018
CURLOPT_HTTPHEADER = 10023
CURLOPT_CAINFO = 10065
CURLOPT_CONNECTTIMEOUT = 78
CURLOPT_CONNECT_ONLY = 141
CURLOPT_TCP_KEEPALIVE = 213
CURLOPT_TCP_KEEPIDLE = 214
CURLOPT_TCP_KEEPINTVL = 215
CURLOPT_PROXY_CAINFO = 10246
CURLINFO_RESPONSE_CODE = 0x200002

CURLE_OK = 0
CURLE_AGAIN = 81

CURLWS_TEXT = 1 << 0
CURLWS_BINARY = 1 << 1
CURLWS_CONT = 1 << 2
CURLWS_CLOSE = 1 << 3
CURLWS_PING = 1 << 4
CURLWS_PONG = 1 << 6


class CurlWsFrame(ctypes.Structure):
    _fields_ = [
        ("age", ctypes.c_int),
        ("flags", ctypes.c_int),
        ("offset", ctypes.c_longlong),
        ("bytesleft", ctypes.c_longlong),
        ("len", ctypes.c_size_t),
    ]


def emit(payload: dict) -> None:
    sys.stdout.write(json.dumps(payload, separators=(",", ":")) + "\n")
    sys.stdout.flush()


def load_libcurl() -> ctypes.CDLL:
    for candidate in ("libcurl.so.4", "libcurl.so", ctypes.util.find_library("curl")):
        if not candidate:
            continue
        try:
            lib = ctypes.CDLL(candidate)
            if hasattr(lib, "curl_ws_recv") and hasattr(lib, "curl_easy_perform"):
                return lib
        except OSError:
            continue
    raise RuntimeError("libcurl with WebSocket support (curl_ws_recv) not available")


def main() -> int:
    raw_line = sys.stdin.readline()
    if not raw_line:
        emit({"type": "error", "message": "Missing WebSocket config on stdin"})
        return 1

    try:
        cfg = json.loads(raw_line)
        url = str(cfg["url"])
        headers = cfg.get("headers") or {}
    except Exception as exc:
        emit({"type": "error", "message": f"Invalid bridge config: {exc}"})
        return 1

    try:
        lib = load_libcurl()
    except Exception as exc:
        emit({"type": "error", "message": str(exc)})
        return 1

    lib.curl_easy_init.restype = ctypes.c_void_p
    lib.curl_easy_cleanup.argtypes = [ctypes.c_void_p]
    lib.curl_slist_append.argtypes = [ctypes.c_void_p, ctypes.c_char_p]
    lib.curl_slist_append.restype = ctypes.c_void_p
    lib.curl_slist_free_all.argtypes = [ctypes.c_void_p]
    lib.curl_easy_setopt.argtypes = [ctypes.c_void_p, ctypes.c_int, ctypes.c_void_p]
    lib.curl_easy_setopt.restype = ctypes.c_int
    lib.curl_easy_perform.argtypes = [ctypes.c_void_p]
    lib.curl_easy_perform.restype = ctypes.c_int
    lib.curl_easy_getinfo.argtypes = [ctypes.c_void_p, ctypes.c_int, ctypes.c_void_p]
    lib.curl_easy_getinfo.restype = ctypes.c_int
    lib.curl_easy_strerror.argtypes = [ctypes.c_int]
    lib.curl_easy_strerror.restype = ctypes.c_char_p
    lib.curl_ws_recv.argtypes = [
        ctypes.c_void_p,
        ctypes.c_void_p,
        ctypes.c_size_t,
        ctypes.POINTER(ctypes.c_size_t),
        ctypes.POINTER(ctypes.POINTER(CurlWsFrame)),
    ]
    lib.curl_ws_recv.restype = ctypes.c_int
    lib.curl_ws_send.argtypes = [
        ctypes.c_void_p,
        ctypes.c_void_p,
        ctypes.c_size_t,
        ctypes.POINTER(ctypes.c_size_t),
        ctypes.c_longlong,
        ctypes.c_uint,
    ]
    lib.curl_ws_send.restype = ctypes.c_int

    curl = lib.curl_easy_init()
    if not curl:
        emit({"type": "error", "message": "curl_easy_init failed"})
        return 1

    slist = ctypes.c_void_p()
    errbuf = ctypes.create_string_buffer(256)

    try:
        for k, v in headers.items():
            if not v:
                continue
            header_bytes = f"{k}: {v}".encode("utf-8")
            slist = lib.curl_slist_append(slist, header_bytes)

        url_bytes = url.encode("utf-8")
        lib.curl_easy_setopt(curl, CURLOPT_URL, ctypes.c_char_p(url_bytes))
        if not any(k.lower() == "user-agent" for k in headers):
            lib.curl_easy_setopt(curl, CURLOPT_USERAGENT, ctypes.c_char_p(b"curl/8.23.0"))
        lib.curl_easy_setopt(curl, CURLOPT_ERRORBUFFER, errbuf)
        lib.curl_easy_setopt(curl, CURLOPT_CONNECTTIMEOUT, ctypes.c_void_p(10))
        lib.curl_easy_setopt(curl, CURLOPT_CONNECT_ONLY, ctypes.c_void_p(2))
        lib.curl_easy_setopt(curl, CURLOPT_TCP_KEEPALIVE, ctypes.c_void_p(1))
        lib.curl_easy_setopt(curl, CURLOPT_TCP_KEEPIDLE, ctypes.c_void_p(30))
        lib.curl_easy_setopt(curl, CURLOPT_TCP_KEEPINTVL, ctypes.c_void_p(10))
        ca_bundle = next(
            (
                os.environ[k].strip()
                for k in ("CURL_CA_BUNDLE", "SSL_CERT_FILE", "REQUESTS_CA_BUNDLE")
                if os.environ.get(k) and os.path.isfile(os.environ[k].strip())
            ),
            None,
        )
        if ca_bundle:
            ca_bytes = ca_bundle.encode("utf-8")
            lib.curl_easy_setopt(curl, CURLOPT_CAINFO, ctypes.c_char_p(ca_bytes))
            lib.curl_easy_setopt(curl, CURLOPT_PROXY_CAINFO, ctypes.c_char_p(ca_bytes))
        if slist:
            lib.curl_easy_setopt(curl, CURLOPT_HTTPHEADER, slist)

        rc = lib.curl_easy_perform(curl)
        if rc != CURLE_OK:
            status_code = ctypes.c_long(0)
            lib.curl_easy_getinfo(curl, CURLINFO_RESPONSE_CODE, ctypes.byref(status_code))
            err_detail = errbuf.value.decode("utf-8", "replace").strip()
            if not err_detail:
                err_detail = lib.curl_easy_strerror(rc).decode("utf-8", "replace")
            emit(
                {
                    "type": "error",
                    "status": int(status_code.value) if status_code.value else None,
                    "message": err_detail,
                }
            )
            emit({"type": "close", "code": 1006, "reason": err_detail})
            return 1

        emit({"type": "open"})

        stop_event = threading.Event()

        def watch_stdin() -> None:
            try:
                stdin_fd = sys.stdin.fileno()
                while os.read(stdin_fd, 64):
                    pass
            except Exception:
                pass
            finally:
                stop_event.set()

        watcher = threading.Thread(target=watch_stdin, daemon=True)
        watcher.start()

        buf = ctypes.create_string_buffer(65536)
        rlen = ctypes.c_size_t(0)
        meta = ctypes.POINTER(CurlWsFrame)()
        msg_chunks = bytearray()

        while not stop_event.is_set():
            rc = lib.curl_ws_recv(curl, buf, 65536, ctypes.byref(rlen), ctypes.byref(meta))
            if rc == CURLE_AGAIN:
                time.sleep(0.015)
                continue
            if rc != CURLE_OK:
                err_text = lib.curl_easy_strerror(rc).decode("utf-8", "replace")
                emit({"type": "close", "code": 1006, "reason": err_text})
                break

            frame = meta.contents
            chunk = buf.raw[: rlen.value]

            if frame.flags & CURLWS_CLOSE:
                close_code = 1000
                reason = ""
                if len(chunk) >= 2:
                    close_code = int.from_bytes(chunk[:2], "big")
                    reason = chunk[2:].decode("utf-8", "replace")
                emit({"type": "close", "code": close_code, "reason": reason})
                break

            if frame.flags & (CURLWS_PING | CURLWS_PONG):
                continue

            if chunk:
                msg_chunks.extend(chunk)

            if (frame.flags & CURLWS_CONT) == 0 and frame.bytesleft == 0:
                if frame.flags & CURLWS_TEXT or msg_chunks:
                    emit({"type": "message", "data": msg_chunks.decode("utf-8", "replace")})
                msg_chunks.clear()

        if stop_event.is_set():
            sent = ctypes.c_size_t(0)
            close_payload = (1000).to_bytes(2, "big")
            lib.curl_ws_send(
                curl,
                ctypes.c_char_p(close_payload),
                len(close_payload),
                ctypes.byref(sent),
                0,
                CURLWS_CLOSE,
            )
            emit({"type": "close", "code": 1000, "reason": "charterm-idle"})

        return 0
    finally:
        if slist:
            lib.curl_slist_free_all(slist)
        lib.curl_easy_cleanup(curl)


if __name__ == "__main__":
    raise SystemExit(main())
