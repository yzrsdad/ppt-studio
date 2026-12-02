"""Minimal stdio plugin scaffold for the ppt-studio Anna App."""

import base64
import binascii
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

MANIFEST = {
    "name": "tool-dev-ppt-studio",
    "version": "0.1.0",
    "tools": [
        {
            "name": "convert_legacy_powerpoint",
            "description": "Convert a user-selected PowerPoint 97–2003 presentation or template to PPTX.",
            "parameters": {
                "type": "object",
                "properties": {
                    "extension": {"type": "string", "enum": ["ppt", "pot", "pps"]},
                    "base64": {"type": "string"},
                },
                "required": ["extension", "base64"],
                "additionalProperties": False,
            },
        },
        {
            "name": "template_catalog",
            "description": "List the built-in presentation themes for the Slide Studio editor.",
            "parameters": {
                "type": "object",
                "properties": {},
                "additionalProperties": False,
            },
        }
    ],
}


MAX_BYTES = 20 * 1024 * 1024
COM_CONVERTER = r"""
$ErrorActionPreference = 'Stop'
$app = New-Object -ComObject PowerPoint.Application
$originalSecurity = $app.AutomationSecurity
try {
    # ForceDisable makes the conversion independent of the user's macro settings.
    $app.AutomationSecurity = 3
    $deck = $app.Presentations.Open($env:STUDIO_PPT_INPUT, -1, 0, 0)
    try {
        $deck.SaveCopyAs($env:STUDIO_PPT_OUTPUT, 24, 0)
    } finally {
        $deck.Close()
    }
} finally {
    $app.AutomationSecurity = $originalSecurity
    [void][Runtime.InteropServices.Marshal]::ReleaseComObject($app)
}
"""


def convert_legacy(args: dict) -> dict:
    ext = args.get("extension")
    encoded = args.get("base64", "")
    if ext not in {"ppt", "pot", "pps"} or len(encoded) > (MAX_BYTES * 4 // 3) + 4:
        raise ValueError("请选择 20 MB 以内的 PPT、POT 或 PPS 文件。")
    try:
        contents = base64.b64decode(encoded, validate=True)
    except (TypeError, binascii.Error) as error:
        raise ValueError("PowerPoint 文件内容无法读取。") from error
    if len(contents) > MAX_BYTES or not contents.startswith(bytes.fromhex("d0cf11e0a1b11ae1")):
        raise ValueError("旧版 PowerPoint 文件格式无效。")

    with TemporaryDirectory(prefix="slide-studio-import-") as folder:
        root = Path(folder)
        source = root / ("presentation." + ext)
        output = root / "presentation.pptx"
        source.write_bytes(contents)
        office = shutil.which("soffice") or shutil.which("libreoffice")
        if office:
            profile = root / "profile"
            user = profile / "user"
            user.mkdir(parents=True)
            (user / "registrymodifications.xcu").write_text(
                '<?xml version="1.0"?><oor:items xmlns:oor="http://openoffice.org/2001/registry">'
                '<item oor:path="/org.openoffice.Office.Common/Security/Scripting">'
                '<prop oor:name="MacroSecurityLevel" oor:op="fuse"><value>3</value></prop></item></oor:items>',
                encoding="utf-8",
            )
            command = [office, f"-env:UserInstallation={profile.as_uri()}", "--headless",
                       "--nologo", "--norestore", "--convert-to", "pptx", "--outdir",
                       str(root), str(source)]
            env = None
        elif sys.platform == "win32" and shutil.which("powershell.exe"):
            command = [shutil.which("powershell.exe"), "-NoProfile", "-NonInteractive",
                       "-Command", COM_CONVERTER]
            env = {**os.environ, "STUDIO_PPT_INPUT": str(source), "STUDIO_PPT_OUTPUT": str(output)}
        else:
            raise ValueError("当前运行环境没有 PowerPoint 或 LibreOffice 转换器。")
        try:
            result = subprocess.run(
                command, env=env, capture_output=True, timeout=50,
                creationflags=subprocess.CREATE_NO_WINDOW if sys.platform == "win32" else 0,
            )
        except (OSError, subprocess.TimeoutExpired) as error:
            raise ValueError("旧版 PowerPoint 转换超时或无法启动。请用桌面 PowerPoint 打开后另存为 PPTX。") from error
        if result.returncode != 0 or not output.is_file():
            raise ValueError("暂时无法转换该文件。请确认文件可直接打开、无需密码，或另存为 PPTX。")
        if output.stat().st_size > MAX_BYTES:
            raise ValueError("转换后的文件超过 20 MB，请先在 PowerPoint 中压缩图片。")
        return {"base64": base64.b64encode(output.read_bytes()).decode("ascii")}


def invoke(method: str, args: dict) -> dict:
    # Tool methods MUST return the dispatcher contract envelope:
    #   {"success": True,  "data":  <payload-dict>}
    #   {"success": False, "error": "<reason>"}
    # Anything else surfaces to the iframe as `tool_failed`.
    if method == "convert_legacy_powerpoint":
        try:
            return {"success": True, "data": convert_legacy(args)}
        except ValueError as error:
            return {"success": False, "error": str(error)}
    if method == "template_catalog":
        return {"success": True, "data": {"themes": ["paper", "board", "pop"], "layouts": ["cover", "body", "comparison", "ending"]}}
    return {"success": False, "error": f"unknown method: {method}"}


def main() -> None:
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        req = json.loads(line)
        try:
            if req.get("method") == "describe":
                result = MANIFEST
            elif req.get("method") == "health":
                result = {"status": "ready"}
            elif req.get("method") == "invoke":
                result = invoke(req["params"]["tool"], req["params"].get("arguments", {}))
            else:
                raise ValueError(f"unknown rpc: {req.get('method')}")
            sys.stdout.write(json.dumps({"jsonrpc": "2.0", "id": req.get("id"), "result": result}) + "\n")
        except Exception as e:  # noqa: BLE001
            sys.stdout.write(
                json.dumps(
                    {
                        "jsonrpc": "2.0",
                        "id": req.get("id"),
                        "error": {"code": -32601, "message": str(e)},
                    }
                )
                + "\n"
            )
        sys.stdout.flush()


if __name__ == "__main__":
    main()
