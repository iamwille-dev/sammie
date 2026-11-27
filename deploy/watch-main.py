#!/usr/bin/env python3
"""Watch GitHub main and queue Coolify builds from the private network."""

import json
import os
import re
import subprocess
from pathlib import Path

REPOSITORY = "https://github.com/iamwille-dev/sammie.git"
BRANCH = "refs/heads/main"
ACTIVE = {"queued", "in_progress"}


def coolify(method, path, payload=None):
    arguments = ["/usr/local/bin/coolify-api", method, path]
    if payload is not None:
        arguments.append("-")

    result = subprocess.run(
        arguments,
        input=json.dumps(payload) if payload is not None else None,
        stdout=subprocess.PIPE,
        text=True,
        timeout=20,
        check=True,
    )
    return json.loads(result.stdout)


def main():
    app = os.environ["SAMMIE_COOLIFY_APP_UUID"]
    if not re.fullmatch(r"[a-z0-9]{24}", app):
        raise ValueError("Invalid Coolify application UUID")

    state = Path(os.environ["STATE_DIRECTORY"]) / "last-queued-commit"
    remote = subprocess.check_output(
        ["git", "ls-remote", "--exit-code", REPOSITORY, BRANCH],
        text=True,
        timeout=15,
    )
    commit = remote.split()[0]
    if not re.fullmatch(r"[0-9a-f]{40}", commit):
        raise ValueError("Invalid GitHub commit SHA")
    if state.is_file() and state.read_text().strip() == commit:
        return

    history = coolify("GET", f"/deployments/applications/{app}?take=10")["deployments"]
    if any(item["status"] in ACTIVE for item in history):
        return

    if not history or history[0].get("commit") != commit:
        result = coolify("POST", "/deploy", {"uuid": app})
        deployment = next(
            item["deployment_uuid"]
            for item in result["deployments"]
            if item.get("resource_uuid") == app and item.get("deployment_uuid")
        )
        print(f"Queued Coolify deployment {deployment} for {commit}.", flush=True)

    temporary = state.with_suffix(".tmp")
    temporary.write_text(f"{commit}\n")
    temporary.replace(state)


if __name__ == "__main__":
    main()
