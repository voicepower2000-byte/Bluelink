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
        pyautogui.moveTo(int(round(x * screen_w)), int(round(y * screen_h)))

    elif msg_type == "mouse_move_rel":
        dx = int(round(float(msg["dx"])))
        dy = int(round(float(msg["dy"])))
        pyautogui.moveRel(dx, dy)

    elif msg_type == "mouse_click":
        button = "right" if msg.get("button") == "right" else "left"
        if "x" in msg and "y" in msg and msg["x"] is not None and msg["y"] is not None:
            x = max(0.0, min(1.0, float(msg["x"])))
            y = max(0.0, min(1.0, float(msg["y"])))
            pyautogui.click(
                x=int(round(x * screen_w)),
                y=int(round(y * screen_h)),
                button=button,
            )
        else:
            pyautogui.click(button=button)

    elif msg_type == "mouse_double_click":
        if "x" in msg and "y" in msg and msg["x"] is not None and msg["y"] is not None:
            x = max(0.0, min(1.0, float(msg["x"])))
            y = max(0.0, min(1.0, float(msg["y"])))
            pyautogui.doubleClick(
                x=int(round(x * screen_w)),
                y=int(round(y * screen_h)),
            )
        else:
            pyautogui.doubleClick()

    elif msg_type == "mouse_scroll":
        delta_y = int(round(float(msg["deltaY"])))
        pyautogui.scroll(delta_y)

    elif msg_type == "key_press":
        raw_key = str(msg.get("key", "")).strip()
        if not raw_key:
            return
        mapped = KEY_MAP.get(raw_key.lower(), raw_key.lower() if len(raw_key) == 1 else raw_key)
        pyautogui.press(mapped)

    elif msg_type == "text_input":
        text = str(msg.get("text", ""))
        type_text_unicode(text)


async def bridge_handler(websocket, *_args) -> None:
    print("BlueLink browser host connected.")
    try:
        async for raw in websocket:
            try:
                data = json.loads(raw)
                if isinstance(data, dict):
                    handle_control_message(data)
            except Exception as exc:
                print(f"Ignored malformed event: {exc}")
    except websockets.exceptions.ConnectionClosed:
        pass
    finally:
        print("BlueLink browser host disconnected.")


async def main() -> None:
    print(f"BlueLink Local Bridge listening on ws://{HOST}:{PORT}")
    async with websockets.serve(bridge_handler, HOST, PORT):
        await asyncio.Future()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("\\nBlueLink Local Bridge stopped.")
`;
}
