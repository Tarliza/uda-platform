#!/usr/bin/env python3
"""Enable TOTP MFA enrollment/verification in a DISPOSABLE local Supabase config.toml.

Local Supabase ships with TOTP disabled. Without this, MFA enrollment fails on the disposable
stack. Edits only the [auth.mfa.totp] table and fails loudly if it cannot guarantee both keys are true.
"""
import re
import sys
from pathlib import Path


def enable(text: str) -> str:
    header = re.search(r"(?m)^\[auth\.mfa\.totp\]\s*$", text)
    if not header:
        sep = "" if text.endswith("\n") else "\n"
        return text + sep + "\n[auth.mfa.totp]\nenroll_enabled = true\nverify_enabled = true\n"
    start = header.end()
    nxt = re.search(r"(?m)^\[", text[start:])
    end = start + nxt.start() if nxt else len(text)
    body = text[start:end]
    for key in ("enroll_enabled", "verify_enabled"):
        if re.search(rf"(?m)^\s*{key}\s*=", body):
            body = re.sub(rf"(?m)^(\s*){key}\s*=.*$", rf"\g<1>{key} = true", body, count=1)
        else:
            body = body.rstrip("\n") + f"\n{key} = true\n"
    return text[:start] + body + text[end:]


def verify(text: str) -> None:
    m = re.search(r"(?ms)^\[auth\.mfa\.totp\]\s*$(.*?)(?=^\[|\Z)", text)
    if not m or not re.search(r"(?m)^\s*enroll_enabled\s*=\s*true\s*$", m.group(1)) \
            or not re.search(r"(?m)^\s*verify_enabled\s*=\s*true\s*$", m.group(1)):
        raise SystemExit("TOTP could not be enabled in config.toml")


if __name__ == "__main__":
    path = Path(sys.argv[1] if len(sys.argv) > 1 else "supabase/config.toml")
    result = enable(path.read_text())
    verify(result)
    path.write_text(result)
    print(f"TOTP enrollment and verification enabled in {path}")
