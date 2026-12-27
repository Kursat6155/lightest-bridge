# Contributing

**New level.** Open an issue with the supports, the loads and the difficulty that makes it interesting. In code, a level is one entry in `lightest_bridge/levels.py`; run `python tools/export_levels.py` afterwards. Please keep it to 12 joints across, so that it works on a phone.

**Code.** All of these must pass:

```bash
pip install -e ".[dev]"
ruff check .
pytest -q
python tools/export_levels.py --check
node --test tests_web/*.test.mjs
```
