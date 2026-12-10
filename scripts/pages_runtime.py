"""Materialise the pinned Pyodide distribution for a self-hosted Pages release."""

from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
from pathlib import Path
import time
from urllib.request import urlopen

VERSION = "0.29.0"
BASE = f"https://cdn.jsdelivr.net/pyodide/v{VERSION}/full/"
DIR = Path(__file__).resolve().parents[1] / "site" / ("runtime-" + VERSION)
CORE = {
    "pyodide-lock.json": "701557726114e9a968d2088153414b2f126b8631aa734ed98eaf1797d4e4d087",
    "pyodide.js": "4b189b200cd62705bded5c3982e8ea9edfb4757aae03308f13f7431009992554",
    "pyodide.asm.js": "f1e70077bd701757b2798fc57f540fe39cf23d36ee5cd7c1a9b3a6f35cf500a7",
    "pyodide.asm.wasm": "615172c6b2f5efe53e41d0201a98eb37c1f3aa7675d11cb06b6079b3a6b2bef5",
    "python_stdlib.zip": "e389fbdc394a00d31ff0624386c9e3e52e04727130ac73597a99c477afe4f1ca",
}
LICENSES = {
    "PYODIDE-LICENSE": (
        "https://raw.githubusercontent.com/pyodide/pyodide/0.29.0/LICENSE",
        "1f256ecad192880510e84ad60474eab7589218784b9a50bc7ceee34c2b91f1d5",
    ),
    "CPYTHON-LICENSE": (
        "https://raw.githubusercontent.com/python/cpython/v3.13.2/LICENSE",
        "78b12c3a81360b357002334f0e70ea0e92eebf7a9b358805c03c48484945f3bb",
    ),
    "EMSCRIPTEN-LICENSE": (
        "https://raw.githubusercontent.com/emscripten-core/emscripten/4.0.9/LICENSE",
        "620a78084fc7ca97c0b5dea9abf891f3ffcadfdbf305276f099c9c4e12fc1d86",
    ),
}


def fetch(entry):
    name, (url, expected) = entry
    path = DIR / name
    if path.exists() and hashlib.sha256(path.read_bytes()).hexdigest() == expected:
        return
    for attempt in range(3):
        try:
            with urlopen(url, timeout=60) as res:
                data = res.read()
            if hashlib.sha256(data).hexdigest() != expected:
                raise ValueError(f"Unexpected SHA-256 for {name}")
            part = path.with_suffix(path.suffix + ".part")
            part.write_bytes(data)
            part.replace(path)
            return
        except OSError:
            if attempt == 2:
                raise
            time.sleep(attempt + 1)


def prepare():
    DIR.mkdir(parents=True, exist_ok=True)
    fetch(
        ("pyodide-lock.json", (BASE + "pyodide-lock.json", CORE["pyodide-lock.json"]))
    )
    packages = json.loads((DIR / "pyodide-lock.json").read_bytes())["packages"]
    assets = {name: (BASE + name, digest) for name, digest in CORE.items()}
    assets.update(LICENSES)

    def include(name):
        package = packages[name.lower().replace("_", "-")]
        file = package["file_name"]
        if file in assets:
            return
        assets[file] = (BASE + file, package["sha256"])
        for dependency in package["depends"]:
            include(dependency)

    for name in ("numpy", "opencv-python", "pillow", "fastapi", "sqlite3", "hashlib"):
        include(name)
    with ThreadPoolExecutor(max_workers=6) as pool:
        list(pool.map(fetch, assets.items()))


if __name__ == "__main__":
    prepare()
