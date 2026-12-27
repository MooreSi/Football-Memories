"""scripts/mac/on-macbook.sh: a job started on the mini runs on the MacBook instead (rule 97)."""

import os
import subprocess
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "mac" / "on-macbook.sh"


@pytest.fixture
def run(tmp_path):
    """The script with ssh and rsync replaced by recorders, so nothing leaves this machine."""
    home, log = tmp_path / "home", tmp_path / "log"
    (home / "Football-Memories-Workspace" / "research" / "a b").mkdir(parents=True)
    (home / "Football Memories" / "frontend").mkdir(parents=True)
    for name in ("ssh", "rsync"):
        fake = tmp_path / name
        fake.write_text(
            f'#!/bin/bash\nprintf "{name}" >>"{log}"\nprintf "|%s" "$@" >>"{log}"\n'
            f'echo >>"{log}"\nexit "${{FAKE_EXIT_{name}:-0}}"\n'
        )
        fake.chmod(0o755)

    def go(*args, cwd="Football-Memories-Workspace/research/a b", **env):
        done = subprocess.run(
            ["/bin/bash", str(SCRIPT), *args],
            cwd=home / cwd,
            env={
                **os.environ,
                "HOME": str(home),
                "FM_SSH": str(tmp_path / "ssh"),
                "FM_RSYNC": str(tmp_path / "rsync"),
                **env,
            },
            capture_output=True,
            text=True,
            timeout=20,
        )
        return done, log.read_text().splitlines() if log.exists() else [], home

    return go


def test_the_command_runs_there_in_the_same_folder_with_its_arguments_whole(run):
    done, calls, home = run("--", "node", "x y.mjs")
    assert done.returncode == 0, done.stderr
    assert calls[-1].startswith("ssh|")
    folder = str(home / "Football-Memories-Workspace/research/a b").replace(" ", "\\ ")
    assert f"cd {folder} && " in calls[-1]
    assert calls[-1].endswith("node x\\ y.mjs ")


def test_what_it_needs_is_copied_first_and_never_deletes_or_sends_secrets(run):
    done, calls, _ = run("--sync", ".", "--", "true")
    assert done.returncode == 0, done.stderr
    copy = next(i for i, c in enumerate(calls) if c.startswith("rsync|"))
    assert copy < len(calls) - 1
    assert "--exclude=.env*" in calls[copy]
    assert "--delete" not in calls[copy]


def test_the_app_checkout_goes_inside_the_workspace_on_the_macbook(run):
    done, calls, home = run("--sync", ".", "--", "true", cwd="Football Memories/frontend")
    assert done.returncode == 0, done.stderr
    there = str(home / "Football-Memories-Workspace/on-macbook/Football Memories/frontend")
    assert f"cd {there.replace(' ', chr(92) + ' ')} && " in calls[-1]


@pytest.mark.parametrize("live", ["Football-Video-Node", "Football-Analytics-Store"])
def test_it_refuses_to_copy_over_the_macbooks_live_folders(run, tmp_path, live):
    (tmp_path / "home" / live).mkdir()
    done, calls, home = run("--sync", str(tmp_path / "home" / live), "--", "true")
    assert done.returncode == 2
    assert calls == []


def test_a_failed_copy_stops_it_and_the_commands_own_exit_code_comes_back(run):
    done, calls, _ = run("--sync", ".", "--", "true", FAKE_EXIT_rsync="12")
    assert done.returncode != 0
    assert "true" not in calls[-1].split("|")[-1]
    done, _, _ = run("--", "false", FAKE_EXIT_ssh="7")
    assert done.returncode == 7
