"""Compatibility entry point for the revised Connected-default Pages suite."""
import runpy
from pathlib import Path
runpy.run_path(str(Path(__file__).with_name('pages_connected_browser.py')),run_name='__main__')
