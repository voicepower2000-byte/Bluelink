export const BRIDGE_INSTALL_COMMAND =
  'pip install websockets pyautogui && python bluelink_bridge.py';

export function buildBridgePythonScript(): string {
  return `"""
BlueLink Local Control Bridge (bluelink_bridge.py)
Listens on ws://127.0.0.1:8765 and executes remote mouse and keyboard events.

Requirements:
    pip install websockets pyautogui
"""

import asyncio
import json
import platform
import subprocess
import time
import pyautogui
import websockets

HOST = "127.0.0.1"
PORT = 8765

pyautogui.PAUSE = 0
pyautogui.FAILSAFE = False

KEY_MAP = {
    "enter": "enter",
    "return": "enter",
    "backspace": "backspace",
    "tab": "tab",
    "escape": "esc",
    "esc": "esc",
    "space": "space",
    "ctrl": "ctrl",
    "control": "ctrl",
    "alt": "alt",
    "shift": "shift",
}

_last_move_log_ts = 0.0
MOVE_LOG_INTERVAL_SEC = 0.5


def log_move_throttled(message: str) -> None:
    global _last_move_log_ts
    now = time.monotonic()
    if now - _last_move_log_ts >= MOVE_LOG_INTERVAL_SEC:
        _last_move_log_ts = now
        print(message, flush=True)


def copy_to_clipboard(text: str) -> bool:
    system = platform.system()
    try:
        import tkinter as tk

        root = tk.Tk()
        root.withdraw()
        root.clipboard_clear()
        root.clipboard_append(text)
        root.update()
        root.destroy()
        return True
    except Exception:
        pass

    try:
        if system == "Darwin":
            subprocess.run(["pbcopy"], input=text.encode("utf-8"), check=True)
            return True
        if system == "Windows":
            subprocess.run(["clip"], input=text.encode("utf-16le"), check=True)
            return True
        for cmd in (["xclip", "-selection", "clipboard"], ["xsel", "--clipboard", "--input"]):
            try:
                subprocess.run(cmd, input=text.encode("utf-8"), check=True)
                return True
            except FileNotFoundError:
                continue
    except Exception:
        pass
    return False


def type_text_unicode(text: str) -> None:
    if not text:
        return
    if text.isascii():
        pyautogui.write(text, interval=0.01)
        return

    if copy_to_clipboard(text):
        time.sleep(0.03)
        modifier = "command" if platform.system() == "Darwin" else "ctrl"
        pyautogui.hotkey(modifier, "v")
    else:
        pyautogui.write(text, interval=0.01)


def handle_control_message(msg: dict) -> None:
    msg_type = msg.get("type")
    screen_w, screen_h = pyautogui.size()

    if msg_type == "mouse_move":
        x = max(0.0, min(1.0, float(msg["x"])))
        y = max(0.0, min(1.0, float(msg["y"])))
        px = int(round(x * screen_w))
        py = int(round(y * screen_h))
        pyautogui.moveTo(px, py)
        log_move_throttled(f"[EXEC] mouse_move -> ({px}, {py})")

    elif msg_type == "mouse_move_rel":
        dx = int(round(float(msg["dx"])))
        dy = int(round(float(msg["dy"])))
        pyautogui.moveRel(dx, dy)
        log_move_throttled(f"[EXEC] mouse_move_rel -> dx={dx}, dy={dy}")

    elif msg_type == "mouse_click":
        button = "right" if msg.get("button") == "right" else "left"
        if "x" in msg and "y" in msg and msg["x"] is not None and msg["y"] is not None:
            x = max(0.0, min(1.0, float(msg["x"])))
            y = max(0.0, min(1.0, float(msg["y"])))
            px = int(round(x * screen_w))
            py = int(round(y * screen_h))
            pyautogui.click(x=px, y=py, button=button)
            print(f"[EXEC] mouse_click ({button}) at ({px}, {py})", flush=True)
        else:
            pyautogui.click(button=button)
            print(f"[EXEC] mouse_click ({button}) at cursor", flush=True)

    elif msg_type == "mouse_double_click":
        if "x" in msg and "y" in msg and msg["x"] is not None and msg["y"] is not None:
            x = max(0.0, min(1.0, float(msg["x"])))
            y = max(0.0, min(1.0, float(msg["y"])))
            px = int(round(x * screen_w))
            py = int(round(y * screen_h))
            pyautogui.doubleClick(x=px, y=py)
            print(f"[EXEC] mouse_double_click at ({px}, {py})", flush=True)
        else:
            pyautogui.doubleClick()
            print("[EXEC] mouse_double_click at cursor", flush=True)

    elif msg_type == "mouse_scroll":
        delta_y = int(round(float(msg["deltaY"])))
        pyautogui.scroll(delta_y)
        print(f"[EXEC] mouse_scroll deltaY={delta_y}", flush=True)

    elif msg_type == "key_press":
        raw_key = str(msg.get("key", "")).strip()
        if not raw_key:
            return
        mapped = KEY_MAP.get(raw_key.lower(), raw_key.lower() if len(raw_key) == 1 else raw_key)
        pyautogui.press(mapped)
        print(f"[EXEC] key_press -> {mapped}", flush=True)

    elif msg_type == "text_input":
        text = str(msg.get("text", ""))
        type_text_unicode(text)
        print(f"[EXEC] text_input ({len(text)} chars)", flush=True)


async def bridge_handler(websocket, *_args) -> None:
    print("BlueLink browser host connected.", flush=True)
    try:
        async for raw in websocket:
            try:
                data = json.loads(raw)
                if isinstance(data, dict):
                    handle_control_message(data)
            except Exception as exc:
                print(f"Ignored malformed event: {exc}", flush=True)
    except websockets.exceptions.ConnectionClosed:
        pass
    finally:
        print("BlueLink browser host disconnected.", flush=True)


async def main() -> None:
    print(f"BlueLink Local Bridge listening on ws://{HOST}:{PORT}", flush=True)
    async with websockets.serve(bridge_handler, HOST, PORT):
        await asyncio.Future()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("\\nBlueLink Local Bridge stopped.")
`;
}
