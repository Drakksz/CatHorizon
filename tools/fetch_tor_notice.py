#!/usr/bin/env python3
"""Obtém somente o aviso de licença da tag Tor correspondente ao binário.

Não baixa executáveis, não instala componentes e não inicia Tor. O aviso é uma
referência externa da tag, sem alegar correspondência do build Windows inteiro.
"""

import hashlib
import json
from pathlib import Path
import urllib.request


ROOT = Path(__file__).absolute().parents[1]
URL = "https://gitlab.com/torproject/tor/-/raw/tor-0.4.9.16/LICENSE"


def main() -> None:
    request = urllib.request.Request(URL, headers={"User-Agent": "CatHorizon-notices/1.0"})
    with urllib.request.urlopen(request, timeout=30) as response:
        final = response.geturl()
        if not final.startswith("https://gitlab.com/torproject/tor/"):
            raise ValueError("Redirecionamento fora do repositório selecionado.")
        content = response.read(128 * 1024 + 1)
    if len(content) > 128 * 1024 or b'Tor is distributed under the "3-clause BSD" license' not in content:
        raise ValueError("A resposta não contém o aviso de licença esperado.")
    content.decode("utf-8")
    notice = ROOT / "notices" / "Tor-LICENSE"
    notice.parent.mkdir(parents=True, exist_ok=True)
    if notice.exists():
        if notice.read_bytes() != content:
            raise ValueError("Aviso existente difere da origem; arquivo preservado.")
    else:
        with notice.open("xb") as stream:
            stream.write(content)
    report = {
        "url": URL,
        "final_url": final,
        "tag": "tor-0.4.9.16",
        "path": "notices/Tor-LICENSE",
        "size": len(content),
        "sha256": hashlib.sha256(content).hexdigest(),
        "binary_rebuild_identity_verified": False,
        "includes_third_party_and_geoip_notices": True,
        "tor_executed": False,
    }
    path = ROOT / "analysis" / "tor-license.json"
    encoded = (json.dumps(report, ensure_ascii=False, indent=2) + "\n").encode()
    if path.exists():
        if path.read_bytes() != encoded:
            raise ValueError("Relatório existente difere; arquivo preservado.")
    else:
        with path.open("xb") as stream:
            stream.write(encoded)
    print(json.dumps(report, ensure_ascii=False))


if __name__ == "__main__":
    main()
