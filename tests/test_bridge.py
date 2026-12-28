"""Keep the first-run model and exported instructions in sync with the README."""
import json
import os
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]


def test_bridge_example(tmp_path):
    output = tmp_path / 'new bridge'
    command = [sys.executable, str(ROOT / 'examples' / 'bridge.py'), str(output)]
    env = os.environ | {'PYTHONPATH': str(ROOT / 'src')}
    run = subprocess.run(command, capture_output=True, text=True, env=env, check=True)
    summary = json.loads(run.stdout)
    assert summary['status'] == 'pass'
    assert summary['parts'] == 4
    assert summary['connections'] == 16
    assert summary['steps'] == [['base'], ['left', 'right'], ['deck']]
    assert {file.name for file in output.iterdir()} == {
        'assembly.json', 'bom.csv', 'bom.json', 'instructions.md', 'model.ldr',
        'model.mpd', 'scene.json', 'steps.json', 'validation.json',
    }
    check = json.loads((output / 'validation.json').read_text())
    assert {c['lower'] for c in check['connections'] if c['upper'] == 'deck'} == {'left', 'right'}
    assert check['load_capacity']['status'] == 'unknown'
    assert (output / 'model.ldr').read_text().count('0 STEP') == 3
    original = (output / 'assembly.json').read_bytes()
    assert subprocess.run(command, capture_output=True, env=env).returncode != 0
    assert (output / 'assembly.json').read_bytes() == original
