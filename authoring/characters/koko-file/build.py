"""Build this scene's parts sheet and presentation assets."""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from rig import build

if __name__ == '__main__':
    build(Path(__file__).resolve().parent.name)
